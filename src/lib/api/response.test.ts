import { describe, expect, it } from "vitest";
import { apiOk, badRequest, errorMessage, notFound } from "./response";

async function bodyOf(response: Response) {
  return response.json() as Promise<unknown>;
}

describe("api response helpers", () => {
  it("returns standard error bodies", async () => {
    const bad = badRequest("参数错误");
    expect(bad.status).toBe(400);
    expect(await bodyOf(bad)).toEqual({ error: "参数错误" });

    const missing = notFound("不存在");
    expect(missing.status).toBe(404);
    expect(await bodyOf(missing)).toEqual({ error: "不存在" });
  });

  it("returns ok bodies with optional payload", async () => {
    expect(await bodyOf(apiOk())).toEqual({ ok: true });
    expect(await bodyOf(apiOk({ id: "abc" }))).toEqual({ ok: true, id: "abc" });
  });

  it("normalizes unknown errors to messages", () => {
    expect(errorMessage(new Error("失败"))).toBe("失败");
    expect(errorMessage("plain")).toBe("plain");
  });
});
