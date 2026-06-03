const assert = require("assert");
const fs = require("fs");
const path = require("path");

const readme = fs.readFileSync(path.join(__dirname, "..", "README.md"), "utf8");

assert(readme.includes("## HTML Heart Rate Player"), "README should document the player");
assert(readme.includes("heart_rate_player/heart_rate_player.html"), "README should mention the player HTML");
assert(readme.includes("node heart_rate_player/server.js"), "README should include the local server command");
assert(readme.includes("data=../serial_monitor_20260603_150257.txt"), "README should show data query usage");
assert(readme.includes("GitHub Pages"), "README should mention static deployment");

console.log("player readme tests passed");
