import { AuthStorage, getAgentDir, ModelRegistry, SettingsManager, DefaultResourceLoader } from "@earendil-works/pi-coding-agent";
import { jsonResponse } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET() {
  const cwd = process.cwd();
  const agentDir = getAgentDir();
  const authStorage = AuthStorage.create();
  const modelRegistry = ModelRegistry.create(authStorage);
  const availableModels = modelRegistry.getAvailable();
  const settingsManager = SettingsManager.create(cwd, agentDir);
  const loader = new DefaultResourceLoader({ cwd, agentDir, settingsManager });
  await loader.reload();

  return jsonResponse({
    agentDir,
    hasAnyAuth: authStorage.list().length > 0,
    availableModelCount: availableModels.length,
    defaultProvider: settingsManager.getDefaultProvider(),
    defaultModel: settingsManager.getDefaultModel(),
    defaultThinkingLevel: settingsManager.getDefaultThinkingLevel(),
    skills: loader.getSkills().skills.map((s) => ({ name: s.name, description: s.description, source: s.sourceInfo.source })),
    modelConfigError: modelRegistry.getError() ?? null,
    settingsErrors: settingsManager.drainErrors().map((e) => e.error.message),
  });
}
