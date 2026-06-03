const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

assert(fs.existsSync(path.join(root, "index.html")), "root index.html should exist for GitHub Pages");
assert(fs.existsSync(path.join(root, ".nojekyll")), ".nojekyll should exist for GitHub Pages static serving");
assert(fs.existsSync(path.join(root, ".gitignore")), ".gitignore should exist before git init");
assert(fs.existsSync(path.join(root, "package.json")), "package.json should exist with test and serve scripts");

const indexHtml = read("index.html");
assert(indexHtml.includes("heart_rate_player/heart_rate_player.html"), "index should link to the player");
assert(indexHtml.includes("serial_monitor_20260603_150257.txt"), "index should link to a sample recording");
assert(indexHtml.includes("type=\"file\""), "index should mention file-based playback");
assert(indexHtml.includes("new URLSearchParams(window.location.search).get(\"data\")"), "index should read root data query");
assert(indexHtml.includes("location.replace(target)"), "index should forward root data query to the player");

const gitignore = read(".gitignore");
assert(gitignore.includes("desktop.ini"), ".gitignore should ignore Windows metadata");
assert(gitignore.includes("node_modules/"), ".gitignore should ignore node_modules");
assert(gitignore.includes("*.xlsx"), ".gitignore should ignore generated spreadsheet exports");
assert(!gitignore.includes("serial_monitor_*.txt"), "serial monitor text files should stay deployable");

const packageJson = JSON.parse(read("package.json"));
assert.strictEqual(packageJson.private, true);
assert.strictEqual(packageJson.scripts.serve, "node heart_rate_player/server.js");
assert(packageJson.scripts.test.includes("player_browser_interaction.test.js"), "test script should include browser interaction smoke test");
assert(packageJson.scripts["test:fast"].includes("player_http.test.js"), "fast test script should include HTTP static serving");

const readme = read("README.md");
assert(readme.includes("## GitHub Pages Deployment"), "README should include GitHub Pages deployment steps");
assert(readme.includes("git init"), "README should explain first git setup");
assert(readme.includes("npm test"), "README should explain verification before deploy");
assert(readme.includes("npm.cmd test"), "README should include the Windows PowerShell npm command");

console.log("deploy readiness tests passed");
