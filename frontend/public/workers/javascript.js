/* JavaScript runner: student code runs here, inside a Worker, never on the page's main thread.
   The page terminates this worker on timeout (infinite loops). */
"use strict";

function fmt(v) {
  if (typeof v === "string") return v;
  try {
    return typeof v === "object" && v !== null ? JSON.stringify(v) : String(v);
  } catch {
    return String(v);
  }
}

self.onmessage = function (e) {
  var m = e.data;
  if (m.type === "init") {
    self.postMessage({ type: "ready" });
    return;
  }
  if (m.type !== "run") return;
  var out = [];
  var lines = String(m.stdin || "").split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  var log = function () {
    out.push(Array.prototype.map.call(arguments, fmt).join(" "));
  };
  var fakeConsole = { log: log, info: log, warn: log, error: log };
  var readLine = function () {
    return lines.length ? lines.shift() : null;
  };
  var result = { stdout: "" };
  try {
    // console / print / input / prompt / readline are the only "globals" the student needs
    var fn = new Function("console", "print", "input", "prompt", "readline", '"use strict";\n' + m.code);
    fn(fakeConsole, log, readLine, readLine, readLine);
  } catch (err) {
    result.error = err && err.name ? err.name + ": " + err.message : String(err);
  }
  result.stdout = out.join("\n");
  self.postMessage({ type: "result", id: m.id, result: result });
};
