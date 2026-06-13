import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // 上层目录存在其他 lockfile，显式声明项目根
  turbopack: { root: path.resolve(__dirname) },
  // puppeteer / Pi SDK 仅服务端使用，不要被 Turbopack 打包
  serverExternalPackages: ["puppeteer", "@prisma/client", "@earendil-works/pi-coding-agent", "typebox"],
};

export default nextConfig;
