const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const runId = process.pid + "-" + Date.now();
const appPort = 8800 + (process.pid % 400);
const screenshotPath = path.join("C:\\tmp", "heart-rate-player-smoke-" + runId + ".png");
const profilePath = path.join("C:\\tmp", "heart-rate-player-browser-profile-" + runId);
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

async function runBrowser(browserPath) {
  return new Promise((resolve, reject) => {
    const args = [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--user-data-dir=" + profilePath,
      "--window-size=1280,800",
      "--virtual-time-budget=5000",
      "--screenshot=" + screenshotPath,
      "http://127.0.0.1:" + appPort + "/heart_rate_player/heart_rate_player.html?data=../serial_monitor_20260603_150257.txt",
    ];
    let output = "";
    const child = spawn(browserPath, args, { stdio: ["ignore", "pipe", "pipe"] });

    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      output += chunk.toString();
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve(output);
      } else {
        reject(new Error("browser exited with code " + code + ". Output: " + output));
      }
    });
  });
}

(async () => {
  const browserPath = findBrowser();
  assert(browserPath, "expected Edge or Chrome to be installed");

  const server = spawn(process.execPath, ["heart_rate_player/server.js"], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, PORT: String(appPort) },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    await waitForServer(server);
    await runBrowser(browserPath);

    const stats = fs.statSync(screenshotPath);
    assert(stats.size > 10000, "screenshot should contain rendered page pixels");

    console.log("player browser smoke tests passed");
  } finally {
    server.kill();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
