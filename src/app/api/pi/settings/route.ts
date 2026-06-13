import { getAgentDir, SettingsManager } from "@earendil-works/pi-coding-agent";
import { apiOk, badRequest, jsonResponse } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET() {
  const settings = SettingsManager.create(process.cwd(), getAgentDir());
  return jsonResponse({
    defaultProvider: settings.getDefaultProvider() ?? "",
    defaultModel: settings.getDefaultModel() ?? "",
    defaultThinkingLevel: settings.getDefaultThinkingLevel() ?? "medium",
    errors: settings.drainErrors().map((e) => e.error.message),
  });
}

export async function PATCH(req: Request) {
  const body = await req.json();
  const settings = SettingsManager.create(process.cwd(), getAgentDir());
  if (body.defaultProvider !== undefined && body.defaultModel !== undefined) {
    settings.setDefaultModelAndProvider(String(body.defaultProvider), String(body.defaultModel));
  } else {
    if (body.defaultProvider !== undefined) settings.setDefaultProvider(String(body.defaultProvider));
    if (body.defaultModel !== undefined) settings.setDefaultModel(String(body.defaultModel));
  }
  if (body.defaultThinkingLevel !== undefined) {
    const level = String(body.defaultThinkingLevel);
    if (!["off", "minimal", "low", "medium", "high", "xhigh"].includes(level)) {
      return badRequest("无效 thinking level");
    }
    settings.setDefaultThinkingLevel(level as "off" | "minimal" | "low" | "medium" | "high" | "xhigh");
  }
  await settings.flush();
  const errors = settings.drainErrors();
  if (errors.length) return jsonResponse({ ok: false, errors: errors.map((e) => e.error.message) }, { status: 500 });
  return apiOk();
}
