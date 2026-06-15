// 统一的「执行过程可视化」协议：NDJSON 流，每行一个事件。
// step：时间线上的一个步骤（按 key 增量更新）；log：模型/工具的过程区块（按 key 增量更新，可追加内容）；
// result：最终结果；error：失败原因。
export type StepEvent =
  | { type: "step"; key: string; label: string; status: "active" | "done" | "error" }
  | {
      type: "log";
      key: string;
      title: string;
      kind: "agent" | "thinking" | "assistant" | "tool" | "system" | "error";
      status: "active" | "done" | "error";
      text: string;
      append?: boolean;
    }
  | { type: "result"; data: Record<string, unknown> }
  | { type: "error"; message: string };

export type SendStep = (e: StepEvent) => void;

// 把一段会逐步 send 事件的逻辑包装成 NDJSON 流式 Response。
// run 内部应自行 try/catch 并通过 send 下发 error 事件。
export function stepStreamResponse(run: (send: SendStep) => Promise<void>): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send: SendStep = (e) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      try {
        await run(send);
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}

// 把过长的明细裁剪到可读长度，避免把整份简历 JSON 灌进日志区。
const LOG_MAX = 800;
function clip(s: string): string {
  return s.length > LOG_MAX ? `${s.slice(0, LOG_MAX)}…（共 ${s.length} 字）` : s;
}

// 工具入参/出参的预览文案（已带前缀冒号，空值返回空串）。
function preview(v: unknown): string {
  if (v == null) return "";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s ? `：${clip(s)}` : "";
}

// 工具结果优先展示其 text content，否则回退到整体 JSON。
function resultPreview(result: unknown): string {
  const r = result as { content?: Array<{ type?: string; text?: string }> } | null;
  if (r && Array.isArray(r.content)) {
    const txt = r.content.filter((c) => c?.type === "text").map((c) => c?.text ?? "").join("");
    if (txt) return `：${clip(txt)}`;
  }
  return preview(result);
}

// 把 Pi Agent 的会话事件翻译成步骤（时间线）+ 明细日志（模型思考/输出、工具入参出参）。
export function piEventSteps(send: SendStep) {
  let sawAssistant = false;
  let turn = 0;
  let thinkingIndex = 0;
  let textIndex = 0;
  let currentThinkingKey = "";
  let currentTextKey = "";
  const toolKeys = new Map<string, string>();

  return (event: { type: string; [key: string]: unknown }) => {
    if (event.type === "agent_start") {
      turn += 1;
      sawAssistant = false;
      thinkingIndex = 0;
      textIndex = 0;
      currentThinkingKey = "";
      currentTextKey = "";
      send({ type: "step", key: "agent", label: "连接 Pi Agent 会话", status: "active" });
      send({ type: "log", key: `agent:${turn}`, title: "Pi Agent 会话启动", kind: "agent", status: "active", text: "正在连接模型并准备上下文…" });
    } else if (event.type === "message_update") {
      if (!sawAssistant) {
        sawAssistant = true;
        send({ type: "step", key: "agent", label: "Pi Agent 开始分析", status: "done" });
        send({ type: "log", key: `agent:${turn}`, title: "Pi Agent 开始分析", kind: "agent", status: "done", text: "上下文已就绪，开始接收模型增量输出。" });
      }
      // 参考 pi-web：按 assistant message event 把模型输出拆成连续过程区块，而不是混成一个最终日志。
      const ame = event.assistantMessageEvent as { type?: string; delta?: string } | undefined;
      if (ame?.type === "thinking_start") {
        thinkingIndex += 1;
        currentThinkingKey = `thinking:${turn}:${thinkingIndex}`;
        send({ type: "log", key: currentThinkingKey, title: `模型思考 ${thinkingIndex}`, kind: "thinking", status: "active", text: "" });
      } else if (ame?.type === "thinking_delta" && typeof ame.delta === "string") {
        send({ type: "log", key: currentThinkingKey || `thinking:${turn}:${thinkingIndex || 1}`, title: `模型思考 ${thinkingIndex || 1}`, kind: "thinking", status: "active", text: ame.delta, append: true });
      } else if (ame?.type === "thinking_end" && currentThinkingKey) {
        send({ type: "log", key: currentThinkingKey, title: `模型思考 ${thinkingIndex}`, kind: "thinking", status: "done", text: "", append: true });
      } else if (ame?.type === "text_start") {
        textIndex += 1;
        currentTextKey = `assistant:${turn}:${textIndex}`;
        send({ type: "log", key: currentTextKey, title: `模型输出 ${textIndex}`, kind: "assistant", status: "active", text: "" });
      } else if (ame?.type === "text_delta" && typeof ame.delta === "string") {
        send({ type: "log", key: currentTextKey || `assistant:${turn}:${textIndex || 1}`, title: `模型输出 ${textIndex || 1}`, kind: "assistant", status: "active", text: ame.delta, append: true });
      } else if (ame?.type === "text_end" && currentTextKey) {
        send({ type: "log", key: currentTextKey, title: `模型输出 ${textIndex}`, kind: "assistant", status: "done", text: "", append: true });
      }
    } else if (event.type === "tool_execution_start") {
      const name = typeof event.toolName === "string" ? event.toolName : "submit";
      const id = typeof event.toolCallId === "string" ? event.toolCallId : `${name}:${toolKeys.size + 1}`;
      const key = `tool:${id}`;
      toolKeys.set(id, key);
      send({ type: "step", key: `tool:${id}`, label: `调用工具：${name}`, status: "active" });
      send({ type: "log", key, title: `调用工具：${name}`, kind: "tool", status: "active", text: `入参${preview(event.args) || "：无"}` });
    } else if (event.type === "tool_execution_update") {
      const name = typeof event.toolName === "string" ? event.toolName : "submit";
      const id = typeof event.toolCallId === "string" ? event.toolCallId : `${name}:update`;
      const key = toolKeys.get(id) ?? `tool:${id}`;
      send({ type: "log", key, title: `工具执行中：${name}`, kind: "tool", status: "active", text: `\n增量${resultPreview(event.partialResult) || "：收到更新"}`, append: true });
    } else if (event.type === "tool_execution_end") {
      const name = typeof event.toolName === "string" ? event.toolName : "submit";
      const id = typeof event.toolCallId === "string" ? event.toolCallId : `${name}:end`;
      const key = toolKeys.get(id) ?? `tool:${id}`;
      const status = event.isError ? "error" : "done";
      send({ type: "step", key: `tool:${id}`, label: `工具${event.isError ? "失败" : "完成"}：${name}`, status });
      send({ type: "log", key, title: `工具${event.isError ? "失败" : "完成"}：${name}`, kind: "tool", status, text: `\n结果${resultPreview(event.result) || "：无"}`, append: true });
    } else if (event.type === "agent_end") {
      send({ type: "step", key: "agent", label: "Pi Agent 会话完成", status: "done" });
      send({ type: "log", key: `agent-end:${turn}`, title: "Pi Agent 会话完成", kind: "agent", status: "done", text: "模型执行结束，正在整理结构化结果。" });
    }
  };
}
