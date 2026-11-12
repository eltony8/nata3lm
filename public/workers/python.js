/* Python runner (Pyodide) in a *module* Worker (Pyodide 314+ ships its loader as an ES module).
   Keep the version in sync with PYODIDE_VERSION in lib/runners/index.ts. */
var PYODIDE_VERSION = "314.0.7";
var BASE = "https://cdn.jsdelivr.net/pyodide/v" + PYODIDE_VERSION + "/full/";
var pyodide = null;

function cleanTraceback(msg) {
  // Pyodide's traceback starts with its own frames; keep from the student's first line ("<exec>")
  var lines = String(msg).split("\n");
  var i = lines.findIndex(function (l) {
    return l.indexOf('File "<exec>"') >= 0;
  });
  var kept = i >= 0 ? lines.slice(i) : lines.slice(-3);
  return kept
    .join("\n")
    .replace(/File "<exec>", line (\d+)(, in <module>)?/g, "line $1")
    .trim();
}

self.onmessage = async function (e) {
  var m = e.data;
  if (m.type === "init") {
    try {
      const mod = await import(BASE + "pyodide.mjs");
      pyodide = await mod.loadPyodide({ indexURL: BASE });
      self.postMessage({ type: "ready" });
    } catch (err) {
      self.postMessage({ type: "init-error", error: String(err) });
    }
    return;
  }
  if (m.type !== "run") return;
  var out = [];
  var lines = String(m.stdin || "").split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  pyodide.setStdout({
    batched: function (s) {
      out.push(s);
    },
  });
  pyodide.setStderr({
    batched: function (s) {
      out.push(s);
    },
  });
  pyodide.setStdin({
    stdin: function () {
      return lines.length ? lines.shift() : undefined;
    },
  });
  var result = { stdout: "" };
  var globals = pyodide.globals.get("dict")();
  try {
    await pyodide.runPythonAsync(m.code, { globals: globals });
  } catch (err) {
    result.error = cleanTraceback(err && err.message ? err.message : err);
  } finally {
    globals.destroy();
  }
  result.stdout = out.join("\n");
  self.postMessage({ type: "result", id: m.id, result: result });
};
