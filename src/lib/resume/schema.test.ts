import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { resumeSchema } from "./schema";

describe("resumeSchema", () => {
  it("解析 fixture 示例简历", () => {
    const raw = JSON.parse(
      readFileSync(path.resolve(__dirname, "../../../fixtures/jsonresume.sample.json"), "utf8")
    );
    const parsed = resumeSchema.safeParse(raw);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.basics?.name).toBeTruthy();
      expect(parsed.data.work?.length).toBeGreaterThan(0);
    }
  });

  it("接受非标准字段 birthDate/gender", () => {
    const parsed = resumeSchema.safeParse({ basics: { name: "示例", birthDate: "1990-01", gender: "男" } });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.basics?.birthDate).toBe("1990-01");
      expect(parsed.data.basics?.gender).toBe("男");
    }
  });

  it("接受空对象（全字段 optional）", () => {
    expect(resumeSchema.safeParse({}).success).toBe(true);
  });
});
