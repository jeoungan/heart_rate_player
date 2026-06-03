const assert = require("assert");
const fs = require("fs");
const path = require("path");

const htmlPath = path.join(__dirname, "heart_rate_player.html");
const html = fs.readFileSync(htmlPath, "utf8");

[
  "chart",
  "currentTimestamp",
  "currentBpm",
  "hoverDetail",
  "loadedFile",
  "loadButton",
  "loadFileInput",
  "pauseButton",
  "restartButton",
  "sampleCount",
  "scaleLabel",
  "speedLabel",
  "status",
].forEach((id) => {
  assert(html.includes(`id="${id}"`), `expected #${id}`);
});

["0.25", "0.5", "1", "5", "10"].forEach((speed) => {
  assert(html.includes(`data-speed="${speed}"`), `expected speed ${speed}`);
});

assert(html.includes("../heart_rate_recorder/recorder_core.js"), "expected recorder core script");
assert(html.includes("player_core.js"), "expected player core script");
assert(html.includes("new URLSearchParams(window.location.search).get(\"data\")"), "expected data URL loading");
assert(html.includes("PlayerCore.findNearestVisibleSample"), "expected paused hover lookup");
assert(html.includes("PlayerCore.formatMinuteLabel"), "expected minute x-axis labels");
assert(
  html.includes("grid-template-rows: auto auto minmax(0, 1fr) auto;"),
  "main layout should reserve a flexible chart row"
);
assert(!html.includes("calc(100vh - 230px)"), "canvas height should not push controls below the viewport");

console.log("player html tests passed");
