import { describe, expect, it } from "vitest";
import { getAtPath, setAtPath } from "./path";

const sample = {
  basics: { summary: "原简介" },
  work: [
    { name: "公司A", highlights: ["a1", "a2"] },
    { name: "公司B", highlights: ["b1"] },
  ],
};

describe("getAtPath", () => {
  it("读取嵌套字段与数组元素", () => {
    expect(getAtPath(sample, "basics.summary")).toBe("原简介");
    expect(getAtPath(sample, "work[1]")).toEqual({ name: "公司B", highlights: ["b1"] });
    expect(getAtPath(sample, "work[0].highlights[1]")).toBe("a2");
  });

  it("不存在的路径返回 undefined", () => {
    expect(getAtPath(sample, "projects[0]")).toBeUndefined();
  });
});

describe("setAtPath", () => {
  it("替换数组元素且不改原对象（get/set 往返）", () => {
    const next = setAtPath(sample, "work[0]", { name: "公司A改", highlights: ["x"] });
    expect(getAtPath(next, "work[0].name")).toBe("公司A改");
    expect(getAtPath(sample, "work[0].name")).toBe("公司A"); // 原对象不变
  });

  it("替换标量字段", () => {
    const next = setAtPath(sample, "basics.summary", "新简介");
    expect(getAtPath(next, "basics.summary")).toBe("新简介");
  });

  it("越界路径抛错", () => {
    expect(() => setAtPath(sample, "work[9]", {})).toThrow("越界");
  });
});
