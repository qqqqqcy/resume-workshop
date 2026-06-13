import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { resumeSchema } from "./schema";

describe("resumeSchema", () => {
  it("解析 fixture 简历（含非标字段 birthDate/gender）", () => {
    const raw = JSON.parse(
      readFileSync(path.resolve(__dirname, "../../../fixtures/jsonresume.sample.json"), "utf8")
    );
    const parsed = resumeSchema.safeParse(raw);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.basics?.name).toBeTruthy();
      expect(parsed.data.basics?.birthDate).toBeTruthy();
      expect(parsed.data.basics?.gender).toBeTruthy();
      expect(parsed.data.work?.length).toBeGreaterThan(0);
    }
  });

  it("接受空对象（全字段 optional）", () => {
    expect(resumeSchema.safeParse({}).success).toBe(true);
  });
});
