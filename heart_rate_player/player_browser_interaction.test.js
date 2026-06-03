const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const runId = process.pid + "-" + Date.now();
const appPort = 8800 + (process.pid % 400);
const profilePath = path.join("C:\\tmp", "heart-rate-player-interaction-profile-" + runId);
const browserCandidates = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];

function findBrowser() {
  return browserCandidates.find((candidate) => fs.existsSync(candidate));
}

async function waitForServer(child) {
  return new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error("server did not start. Output: " + output)), 3000);

    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
      if (output.includes("Heart rate player:")) {
        clearTimeout(timer);
        resolve();
      }
    });

    child.stderr.on("data", (chunk) => {
      output += chunk.toString();
    });

    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error("server exited early with code " + code + ". Output: " + output));
    });
  });
}

async function waitForDebugPage(port) {
  const endpoint = "http://127.0.0.1:" + port + "/json";

  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(endpoint);
      if (response.ok) {
        const pages = await response.json();
        const page = pages.find((entry) => entry.type === "page");
        if (page && page.webSocketDebuggerUrl) {
          return page.webSocketDebuggerUrl;
        }
      }
    } catch (error) {
      // Browser is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  throw new Error("browser debugging page was not available");
}

async function connectCdp(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl);
  let nextId = 1;
  const pending = new Map();

  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (!message.id || !pending.has(message.id)) {
      return;
    }

    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);

    if (message.error) {
      reject(new Error(JSON.stringify(message.error)));
    } else {
      resolve(message.result);
    }
  });

  return {
    close() {
      socket.close();
    },
    send(method, params) {
      const id = nextId;
      nextId += 1;
      socket.send(JSON.stringify({ id, method, params }));

      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
      });
    },
  };
}

async function evaluate(cdp, expression) {
  let result = null;

  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      result = await cdp.send("Runtime.evaluate", {
        awaitPromise: true,
        expression,
        returnByValue: true,
      });
      break;
    } catch (error) {
      if (!String(error.message).includes("Execution context was destroyed") || attempt === 9) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }

  if (result.exceptionDetails) {
    throw new Error(JSON.stringify(result.exceptionDetails));
  }

  return result.result.value;
}

(async () => {
  const browserPath = findBrowser();
  assert(browserPath, "expected Edge or Chrome to be installed");

  const debugPort = 9300 + (process.pid % 400);
  const server = spawn(process.execPath, ["heart_rate_player/server.js"], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, PORT: String(appPort) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let browser = null;
  let cdp = null;

  try {
    await waitForServer(server);

    browser = spawn(
      browserPath,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        "--user-data-dir=" + profilePath,
        "--window-size=1280,800",
        "--remote-debugging-port=" + debugPort,
        "http://127.0.0.1:" + appPort + "/heart_rate_player/heart_rate_player.html?data=../serial_monitor_20260603_150257.txt",
      ],
      { stdio: ["ignore", "pipe", "pipe"] }
    );

    const webSocketUrl = await waitForDebugPage(debugPort);
    cdp = await connectCdp(webSocketUrl);
    await cdp.send("Runtime.enable");
    await new Promise((resolve) => setTimeout(resolve, 500));
    await evaluate(cdp, "new Promise((resolve) => setTimeout(resolve, 700))");

    const loadedCount = await evaluate(cdp, "document.getElementById('sampleCount').textContent");
    assert(/\d+ \/ 3036/.test(loadedCount), "sample count should show loaded sample total");

    const speedText = await evaluate(
      cdp,
      "document.querySelector('[data-speed=\"5\"]').click(); document.getElementById('speedLabel').textContent"
    );
    assert.strictEqual(speedText, "speed x5");

    const pausedStatus = await evaluate(
      cdp,
      "document.getElementById('pauseButton').click(); document.getElementById('status').textContent"
    );
    assert(pausedStatus.includes("Paused"), "pause button should pause playback");

    const hoverDetail = await evaluate(
      cdp,
      "(() => { const canvas = document.getElementById('chart'); const rect = canvas.getBoundingClientRect(); canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2, bubbles: true })); return document.getElementById('hoverDetail').textContent; })()"
    );
    assert(hoverDetail.includes("value1_value2:"), "paused hover should show sample detail");

    const resumedStatus = await evaluate(
      cdp,
      "document.getElementById('pauseButton').click(); document.getElementById('status').textContent"
    );
    assert(resumedStatus.includes("Playing"), "resume should continue playback");

    const restartedCount = await evaluate(
      cdp,
      "document.getElementById('restartButton').click(); new Promise((resolve) => setTimeout(() => resolve(document.getElementById('sampleCount').textContent), 50))"
    );
    const restartedPosition = Number(restartedCount.split("/")[0].trim());
    assert(restartedPosition >= 1 && restartedPosition < 50, "restart should return near first sample");

    console.log("player browser interaction tests passed");
  } finally {
    if (cdp) {
      cdp.close();
    }
    if (browser) {
      browser.kill();
    }
    server.kill();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
