import { DefaultResourceLoader, getAgentDir, SettingsManager } from "@earendil-works/pi-coding-agent";
import { jsonResponse } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET() {
  const cwd = process.cwd();
  const agentDir = getAgentDir();
  const settingsManager = SettingsManager.create(cwd, agentDir);
  const loader = new DefaultResourceLoader({ cwd, agentDir, settingsManager });
  await loader.reload();
  const loaded = loader.getSkills();
  return jsonResponse({
    skills: loaded.skills.map((s) => ({
      name: s.name,
      description: s.description,
      path: s.filePath,
      scope: s.sourceInfo.scope,
      source: s.sourceInfo.source,
    })),
    diagnostics: loaded.diagnostics,
  });
}
