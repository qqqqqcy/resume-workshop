import { z } from "zod";

// 不支持 json_schema 强约束的中转/自建模型（openai-compatible 等）常把字段“发挥”成
// 对象/数组/带单位的字符串数字。JSON 本身合法，但字段形状可能漂移，
// 因此在 schema 层统一做容错：把异常形状安全压回期望类型。

export function toText(v: unknown): string {
  if (typeof v === "string") return v;
  if (v == null) return "";
  if (Array.isArray(v)) return v.map(toText).join("；");
  if (typeof v === "object") return Object.values(v as Record<string, unknown>).map(toText).join("；");
  return String(v);
}

// 任意形状 → 纯文本字符串
export const looseString = z.preprocess(toText, z.string());

// 任意形状 → 字符串数组（对象/单值都收敛为数组）
export const looseStringArray = z.preprocess(
  (v) => (Array.isArray(v) ? v.map(toText) : v == null ? [] : [toText(v)]),
  z.array(z.string())
);

// "72 分" / "72" / 72 → 72，解析失败回退 0
export const looseNumber = z.preprocess((v) => {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const n = parseFloat(v.replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}, z.number());
