const assert = require("assert");
const { spawn } = require("child_process");

async function waitForServer(child) {
  return new Promise((resolve, reject) => {
    let output = "";

    const timer = setTimeout(() => {
      reject(new Error("server did not start within 3000ms. Output: " + output));
    }, 3000);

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

(async () => {
  const appPort = 8800 + (process.pid % 400);
  const child = spawn(process.execPath, ["heart_rate_player/server.js"], {
    cwd: __dirname + "/..",
    env: { ...process.env, PORT: String(appPort) },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    await waitForServer(child);

    const page = await fetch(
      "http://127.0.0.1:" + appPort + "/heart_rate_player/heart_rate_player.html?data=../serial_monitor_20260603_150257.txt"
    );
    assert.strictEqual(page.status, 200);

    const html = await page.text();
    assert(html.includes("Heart Rate Player"), "page should contain app title");
    assert(html.includes("player_core.js"), "page should load player core");

    const data = await fetch("http://127.0.0.1:" + appPort + "/serial_monitor_20260603_150257.txt");
    assert.strictEqual(data.status, 200);

    const text = await data.text();
    assert(text.includes("value1_value2:"), "sample data should be served");

    console.log("player http tests passed");
  } finally {
    child.kill();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
