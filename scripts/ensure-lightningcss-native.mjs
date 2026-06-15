import { copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const platform = process.platform;
const arch = process.arch;

if (platform !== "darwin" || arch !== "arm64") {
  process.exit(0);
}

const root = process.cwd();
const source = join(root, "node_modules", "lightningcss-darwin-arm64", "lightningcss.darwin-arm64.node");
const target = join(root, "node_modules", "lightningcss.darwin-arm64.node");

if (existsSync(source) && !existsSync(target)) {
  copyFileSync(source, target);
  console.log("[lightningcss] installed darwin-arm64 native fallback for Next dev");
}
