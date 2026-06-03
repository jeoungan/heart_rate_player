const assert = require("assert");
const fs = require("fs");
const path = require("path");

const serverPath = path.join(__dirname, "server.js");
const serverSource = fs.readFileSync(serverPath, "utf8");

assert(serverSource.includes("const root = path.resolve(__dirname, \"..\")"), "server should use repository root");
assert(serverSource.includes("process.env.PORT || 8766"), "server should default to port 8766 and allow test override");
assert(serverSource.includes("/heart_rate_player/heart_rate_player.html"), "server should default to player HTML");
assert(serverSource.includes("\".txt\": \"text/plain; charset=utf-8\""), "server should serve text data files");
assert(serverSource.includes("Cache-Control"), "server should disable cache for preview");

console.log("player server tests passed");
