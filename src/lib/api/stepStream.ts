// 统一的「执行过程可视化」协议：NDJSON 流，每行一个事件。
// step：时间线上的一个步骤（按 key 增量更新）；result：最终结果；error：失败原因。
export type StepEvent =
  | { type: "step"; key: string; label: string; status: "active" | "done" }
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

export function piEventSteps(send: SendStep) {
  let sawAssistant = false;
  return (event: { type: string; [key: string]: unknown }) => {
    if (event.type === "agent_start") {
      send({ type: "step", key: "agent", label: "连接 Pi Agent 会话", status: "active" });
    } else if (event.type === "message_update" && !sawAssistant) {
      sawAssistant = true;
      send({ type: "step", key: "agent", label: "Pi Agent 开始分析", status: "done" });
    } else if (event.type === "tool_execution_start") {
      const name = typeof event.toolName === "string" ? event.toolName : "submit";
      send({ type: "step", key: `tool:${name}`, label: `调用工具：${name}`, status: "active" });
    } else if (event.type === "tool_execution_end") {
      const name = typeof event.toolName === "string" ? event.toolName : "submit";
      send({ type: "step", key: `tool:${name}`, label: `工具完成：${name}`, status: "done" });
    } else if (event.type === "agent_end") {
      send({ type: "step", key: "agent", label: "Pi Agent 会话完成", status: "done" });
    }
  };
}
