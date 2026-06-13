import {
  AuthStorage,
  createAgentSession,
  DefaultResourceLoader,
  defineTool,
  getAgentDir,
  ModelRegistry,
  SessionManager,
  SettingsManager,
  type AgentSessionEvent,
} from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import type { z } from "zod";

export class PiStructuredOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PiStructuredOutputError";
  }
}

export type PiTaskProgress = (event: AgentSessionEvent) => void;

const BASE_SYSTEM = `你是简历工坊内置的简历评估与优化 Agent。
你必须遵守真实性铁律：不得新增雇主、职位、日期、数字指标、技术名词、奖项、证书或任何源简历不支持的事实。
最终结果必须通过指定 submit_* 工具提交；不要用自由文本作为最终答案。`;

export async function runPiSubmitTask<T>(opts: {
  taskName: string;
  submitToolName: string;
  schema: z.ZodType<T>;
  prompt: string;
  system?: string;
  onProgress?: PiTaskProgress;
}): Promise<{ data: T; piSessionId: string; piSessionFile?: string }> {
  let submitted: T | undefined;
  let validationError = "";

  const submitTool = defineTool({
    name: opts.submitToolName,
    label: opts.submitToolName,
    description: `提交${opts.taskName}的最终结构化结果。必须在任务完成时调用。`,
    parameters: Type.Object({ result: Type.Any() }),
    execute: async (_toolCallId, params) => {
      const parsed = opts.schema.safeParse(params.result);
      if (!parsed.success) {
        validationError = parsed.error.issues
          .map((i) => `${i.path.join(".") || "<root>"}: ${i.message}`)
          .join("; ");
        return {
          content: [
            {
              type: "text" as const,
              text: `提交结果不符合 schema，请修正后重新调用 ${opts.submitToolName}。错误：${validationError}`,
            },
          ],
          details: { ok: false, validationError },
        };
      }
      submitted = parsed.data;
      return {
        content: [{ type: "text" as const, text: "结构化结果已接收。" }],
        details: { ok: true, validationError: "" },
        terminate: true,
      };
    },
  });

  const cwd = process.cwd();
  const agentDir = getAgentDir();
  const authStorage = AuthStorage.create();
  const modelRegistry = ModelRegistry.create(authStorage);
  const settingsManager = SettingsManager.create(cwd, agentDir);
  const sessionManager = SessionManager.create(cwd);
  sessionManager.appendSessionInfo(opts.taskName);

  const loader = new DefaultResourceLoader({
    cwd,
    agentDir,
    settingsManager,
    systemPromptOverride: () => `${BASE_SYSTEM}\n\n${opts.system ?? ""}`,
  });
  await loader.reload();

  const { session } = await createAgentSession({
    cwd,
    agentDir,
    authStorage,
    modelRegistry,
    settingsManager,
    sessionManager,
    resourceLoader: loader,
    noTools: "all",
    tools: [opts.submitToolName],
    customTools: [submitTool],
  });

  const unsubscribe = session.subscribe((event) => opts.onProgress?.(event));
  try {
    await session.prompt(`${opts.prompt}\n\n请仅在准备好最终结果时调用 ${opts.submitToolName} 工具，参数为 { "result": ... }。`);
    if (!submitted) {
      throw new PiStructuredOutputError(
        validationError
          ? `Pi Agent 未提交合法结构化结果：${validationError}`
          : `Pi Agent 未调用 ${opts.submitToolName} 提交结构化结果`
      );
    }
    return {
      data: submitted,
      piSessionId: session.sessionId,
      piSessionFile: session.sessionFile,
    };
  } finally {
    unsubscribe();
    session.dispose();
  }
}
