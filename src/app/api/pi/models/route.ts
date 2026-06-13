import { AuthStorage, ModelRegistry } from "@earendil-works/pi-coding-agent";
import { jsonResponse } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET() {
  const authStorage = AuthStorage.create();
  const modelRegistry = ModelRegistry.create(authStorage);
  const models = modelRegistry.getAvailable().map((m) => ({
    id: m.id,
    name: m.name,
    provider: m.provider,
    api: m.api,
    reasoning: m.reasoning,
    input: m.input,
    contextWindow: m.contextWindow,
    maxTokens: m.maxTokens,
  }));
  return jsonResponse({ models, error: modelRegistry.getError() ?? null });
}
