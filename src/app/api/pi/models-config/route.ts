import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { getAgentDir } from "@earendil-works/pi-coding-agent";
import { badRequest, errorMessage, jsonResponse } from "@/lib/api/response";

export const dynamic = "force-dynamic";

function modelsPath() {
  return path.join(getAgentDir(), "models.json");
}

function maskSecrets(value: unknown): unknown {
  if (typeof value === "string") {
    if (value.startsWith("sk-") || value.length > 24) return `${value.slice(0, 4)}****${value.slice(-4)}`;
    return value;
  }
  if (Array.isArray(value)) return value.map(maskSecrets);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, /key|token|secret|authorization/i.test(k) ? maskSecrets(String(v ?? "")) : maskSecrets(v)])
    );
  }
  return value;
}

export async function GET() {
  try {
    const text = await readFile(modelsPath(), "utf8");
    const parsed = JSON.parse(text);
    const redacted = maskSecrets(parsed);
    return jsonResponse({ exists: true, config: redacted, preview: JSON.stringify(redacted, null, 2) });
  } catch (err) {
    return jsonResponse({ exists: false, config: null, preview: "", error: errorMessage(err) });
  }
}

export async function PATCH(req: Request) {
  const { raw } = await req.json();
  if (typeof raw !== "string") return badRequest("raw 必须是 JSON 字符串");
  try {
    JSON.parse(raw);
    await mkdir(path.dirname(modelsPath()), { recursive: true });
    await writeFile(modelsPath(), raw, "utf8");
    return jsonResponse({ ok: true });
  } catch (err) {
    return badRequest(`models.json 不合法：${errorMessage(err)}`);
  }
}
