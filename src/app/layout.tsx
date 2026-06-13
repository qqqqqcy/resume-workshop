import type { Metadata } from "next";
import { Sidebar } from "@/components/Sidebar";
import "./globals.css";

export const metadata: Metadata = {
  title: "简历工坊",
  description: "简历生成、优化、验证与考核",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" className="antialiased">
      <body>
        <div className="app-shell">
          <Sidebar />
          <main className="app-main">
            <div className="content-frame">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
