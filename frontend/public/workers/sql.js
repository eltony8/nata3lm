/* SQL runner (sql.js / SQLite) in a Worker. Keep the version in sync with SQLJS_VERSION in lib/runners/index.ts.
   Every query runs on a fresh copy of the database, so a DELETE in one attempt doesn't affect the next. */
"use strict";
var SQLJS_VERSION = "1.15.2";
var BASE = "https://cdn.jsdelivr.net/npm/sql.js@" + SQLJS_VERSION + "/dist/";
var SQL = null;
var snapshot = null;

self.onmessage = async function (e) {
  var m = e.data;
  if (m.type === "init") {
    try {
      importScripts(BASE + "sql-wasm.js");
      SQL = await self.initSqlJs({
        locateFile: function (f) {
          return BASE + f;
        },
      });
      var db = new SQL.Database();
      var setup = m.setup || {};
      if (setup.schema) db.run(setup.schema);
      if (setup.seed) db.run(setup.seed);
      snapshot = db.export();
      db.close();
      self.postMessage({ type: "ready" });
    } catch (err) {
      self.postMessage({ type: "init-error", error: String(err && err.message ? err.message : err) });
    }
    return;
  }
  if (m.type !== "run") return;
  var result = { stdout: "" };
  var db = new SQL.Database(snapshot);
  try {
    var res = db.exec(m.code);
    var last = res[res.length - 1];
    result.table = last ? { columns: last.columns, rows: last.values } : { columns: [], rows: [] };
  } catch (err) {
    result.error = String(err && err.message ? err.message : err);
  } finally {
    db.close();
  }
  self.postMessage({ type: "result", id: m.id, result: result });
};
