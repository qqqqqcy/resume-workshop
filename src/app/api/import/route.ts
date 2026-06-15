import { prisma } from "@/lib/db";
import { errorMessage } from "@/lib/api/response";
import { stepStreamResponse, piEventSteps } from "@/lib/api/stepStream";
import { fileToText } from "@/lib/parsing/extract";
import { runPiSubmitTask } from "@/lib/pi/structured";
import { partialResumeSchema } from "@/lib/resume/schema";
import { EXTRACT_SYSTEM, extractPrompt } from "@/lib/prompts/extract";
import { mergeDocuments } from "@/lib/resume/merge";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

type FileResult = { id: string; filename: string; status: "ok" | "error"; error?: string };

// POST multipart：流式逐个抽取文件 → 存 SourceDocument → 合并为一份 JSON Resume。
// 通过 NDJSON 步骤流实时下发每个文件的执行步骤与失败原因。
export async function POST(req: Request) {
  const formData = await req.formData();
  const files = formData.getAll("files") as File[];

  return stepStreamResponse(async (send) => {
    if (files.length === 0) {
      send({ type: "error", message: "请至少上传一个文件" });
      return;
    }

    const results: FileResult[] = [];
    const okDocs: Array<{ id: string; filename: string; json: string }> = [];

    for (const file of files) {
      const key = `file:${file.name}`;
      send({ type: "step", key, label: `解析文件：${file.name}`, status: "active" });
      try {
        const bytes = Buffer.from(await file.arrayBuffer());
        const extracted = await fileToText(file.name, file.type || "application/octet-stream", bytes);

        let extractedJson: string;
        if (extracted.directJson) {
          extractedJson = JSON.stringify(extracted.directJson);
          send({ type: "step", key, label: `已识别为 JSON Resume：${file.name}`, status: "done" });
        } else {
          send({ type: "step", key, label: `调用模型抽取：${file.name}`, status: "active" });
          const { data: partial } = await runPiSubmitTask({
            taskName: `抽取简历：${file.name}`,
            submitToolName: "submit_resume_extract",
            schema: partialResumeSchema,
            system: EXTRACT_SYSTEM,
            prompt: extractPrompt(extracted.filename, extracted.rawText),
            onProgress: piEventSteps(send),
          });
          extractedJson = JSON.stringify(partial);
          send({ type: "step", key, label: `抽取完成：${file.name}`, status: "done" });
        }

        const doc = await prisma.sourceDocument.create({
          data: {
            resumeId: null,
            filename: extracted.filename,
            mimeType: extracted.mimeType,
            rawText: extracted.rawText,
            extractedJson,
          },
        });
        okDocs.push({ id: doc.id, filename: extracted.filename, json: extractedJson });
        results.push({ id: doc.id, filename: file.name, status: "ok" });
      } catch (err) {
        const msg = errorMessage(err);
        send({ type: "step", key, label: `失败：${file.name} — ${msg}`, status: "error" });
        results.push({ id: "", filename: file.name, status: "error", error: msg });
      }
    }

    if (okDocs.length === 0) {
      send({ type: "error", message: "所有文件都抽取失败，请展开步骤查看每个文件的具体原因" });
      return;
    }

    let resume;
    let conflicts;
    try {
      send({
        type: "step",
        key: "merge",
        label: okDocs.length > 1 ? "合并多份材料（调用模型）" : "整理抽取结果",
        status: "active",
      });
      const merged = await mergeDocuments(
        okDocs.map((d) => ({ filename: d.filename, json: d.json })),
        okDocs.length > 1 ? piEventSteps(send) : undefined
      );
      resume = merged.resume;
      conflicts = merged.conflicts;
      send({ type: "step", key: "merge", label: "合并完成", status: "done" });
    } catch (err) {
      send({ type: "error", message: `合并失败：${errorMessage(err)}` });
      return;
    }

    send({ type: "result", data: { resume, conflicts, results, documentIds: okDocs.map((d) => d.id) } });
  });
}
