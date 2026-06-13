import { describe, expect, it } from "vitest";
import { keywordCoverage, keywordInText } from "./keywords";

describe("keywordInText", () => {
  it("ASCII 关键词按词边界匹配", () => {
    expect(keywordInText("React", "熟悉 React 组件体系")).toBe(true);
    expect(keywordInText("React", "Reactive Resume")).toBe(false);
    expect(keywordInText("Go", "在 Google 工作")).toBe(false);
    expect(keywordInText("Go", "使用 Go 开发服务")).toBe(true);
  });

  it("中文关键词用子串匹配", () => {
    expect(keywordInText("组件体系", "搭建了完整的组件体系与工程化方案")).toBe(true);
    expect(keywordInText("微前端", "做过前端工程化")).toBe(false);
  });

  it("大小写不敏感（ASCII）", () => {
    expect(keywordInText("typescript", "精通 TypeScript")).toBe(true);
  });
});

describe("keywordCoverage", () => {
  it("计算覆盖率并去重", () => {
    const r = keywordCoverage(["React", "react", "微前端", "Go"], "React 与微前端实践");
    expect(r.coverage).toBe(67); // 3 个去重后关键词命中 2 个
    expect(r.missing).toEqual(["Go"]);
  });
});
