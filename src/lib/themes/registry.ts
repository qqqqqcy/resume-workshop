import type { JsonResume } from "@/lib/resume/schema";
// 三个主题 vendor 自 /Users/bytedance/my-project/resume/themes/*（纯函数，render(resume) → 自包含 HTML）
import executiveSlate from "./executive-slate.js";
import sidebarPhotoStrip from "./sidebar-photo-strip.js";
import modernCnCard from "./modern-cn-card.js";

export type ThemeEntry = {
  id: string;
  name: string;
  render: (resume: JsonResume) => string;
};

export const THEMES: ThemeEntry[] = [
  { id: "executive-slate", name: "行政石板", render: executiveSlate.render },
  { id: "sidebar-photo-strip", name: "侧栏照片", render: sidebarPhotoStrip.render },
  { id: "modern-cn-card", name: "现代卡片", render: modernCnCard.render },
];

export const DEFAULT_THEME = "executive-slate";

export function renderResume(resume: JsonResume, themeId?: string): string {
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES.find((t) => t.id === DEFAULT_THEME)!;
  return theme.render(resume);
}
