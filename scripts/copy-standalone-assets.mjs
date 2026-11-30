import { cpSync, existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const standaloneFrontend = path.join(root, "frontend", ".next", "standalone", "frontend");

if (existsSync(standaloneFrontend)) {
  const staticSrc = path.join(root, "frontend", ".next", "static");
  const staticDst = path.join(standaloneFrontend, ".next", "static");
  const publicSrc = path.join(root, "frontend", "public");
  const publicDst = path.join(standaloneFrontend, "public");

  if (existsSync(staticSrc)) cpSync(staticSrc, staticDst, { recursive: true, force: true });
  if (existsSync(publicSrc)) cpSync(publicSrc, publicDst, { recursive: true, force: true });
  console.log("[postbuild] Copied static and public assets to standalone bundle.");
}
