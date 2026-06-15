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

// 从事件里捞出 assistant 文本内容（模型若把 JSON 直接打印成文本而非调用工具，可据此兜底）。
function textFromEvent(event: AgentSessionEvent): string {
  const e = event as { messages?: unknown; message?: unknown };
  const msgs = Array.isArray(e.messages) ? e.messages : e.message ? [e.message] : [];
  let out = "";
  for (const m of msgs as Array<{ role?: string; content?: unknown }>) {
    if (!m || m.role !== "assistant") continue;
    const c = m.content;
    if (typeof c === "string") {
      out += c;
    } else if (Array.isArray(c)) {
      for (const b of c as Array<{ type?: string; text?: unknown }>) {
        if (b?.type === "text" && typeof b.text === "string") out += b.text;
      }
    }
  }
  return out;
}

// 尝试从自由文本里解析出一个 JSON 对象（容忍 ```json``` 代码块和前后说明文字）。
function parseJsonObject(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return undefined;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return undefined;
  }
}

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
  let lastAssistantText = "";

  // 兜底：模型没调用工具、而是把结果当文本输出时，尝试直接解析校验。
  function tryRecoverFromText(): boolean {
    if (submitted || !lastAssistantText.trim()) return false;
    const candidate = parseJsonObject(lastAssistantText);
    if (candidate === undefined) return false;
    // 兼容模型把结果包成 { result: ... } 的情况
    const unwrapped =
      candidate && typeof candidate === "object" && "result" in (candidate as Record<string, unknown>)
        ? (candidate as Record<string, unknown>).result
        : candidate;
    const parsed = opts.schema.safeParse(unwrapped);
    if (parsed.success) {
      submitted = parsed.data;
      return true;
    }
    validationError = parsed.error.issues.map((i) => `${i.path.join(".") || "<root>"}: ${i.message}`).join("; ");
    return false;
  }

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

  const unsubscribe = session.subscribe((event) => {
    opts.onProgress?.(event);
    const text = textFromEvent(event);
    if (text.trim()) lastAssistantText = text;
  });
  try {
    await session.prompt(
      `${opts.prompt}\n\n完成后必须调用 ${opts.submitToolName} 工具提交，参数为 { "result": ... }；不要只把结果写成普通文本。`
    );

    // 模型可能把结果当文本输出而没调用工具——先尝试兜底解析。
    if (!submitted) tryRecoverFromText();

    // 仍未拿到结果时，明确提醒模型调用工具，再给一次机会。
    if (!submitted) {
      await session.prompt(
        `你还没有调用 ${opts.submitToolName} 工具。请立即调用它提交最终结果，参数格式为 { "result": ... }，不要用普通文本回答。`
      );
      if (!submitted) tryRecoverFromText();
    }

    if (!submitted) {
      const snippet = lastAssistantText.trim().slice(0, 400);
      throw new PiStructuredOutputError(
        validationError
          ? `Pi Agent 提交的结果不符合要求：${validationError}`
          : `Pi Agent 未调用 ${opts.submitToolName} 提交结构化结果${snippet ? `；模型输出片段：${snippet}` : "（模型未返回可用内容，请检查文档是否为可读文本/扫描件）"}`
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
