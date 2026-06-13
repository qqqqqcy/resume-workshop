import { prisma } from "@/lib/db";
import { badRequest, errorMessage, jsonResponse } from "@/lib/api/response";
import { fileToText } from "@/lib/parsing/extract";
import { runPiSubmitTask } from "@/lib/pi/structured";
import { partialResumeSchema } from "@/lib/resume/schema";
import { EXTRACT_SYSTEM, extractPrompt } from "@/lib/prompts/extract";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// POST multipart：解析每个文件 → 存 SourceDocument → 单文件 Pi Agent 抽取 partial JSON Resume
export async function POST(req: Request) {
  const formData = await req.formData();
  const files = formData.getAll("files") as File[];
  const resumeId = formData.get("resumeId");
  if (files.length === 0) return badRequest("请至少上传一个文件");

  const results: Array<{ id: string; filename: string; status: "ok" | "error"; error?: string }> = [];

  for (const file of files) {
    try {
      const bytes = Buffer.from(await file.arrayBuffer());
      const extracted = await fileToText(file.name, file.type || "application/octet-stream", bytes);

      let extractedJson: string;
      if (extracted.directJson) {
        extractedJson = JSON.stringify(extracted.directJson);
      } else {
        const { data: partial } = await runPiSubmitTask({
          taskName: `抽取简历：${file.name}`,
          submitToolName: "submit_resume_extract",
          schema: partialResumeSchema,
          system: EXTRACT_SYSTEM,
          prompt: extractPrompt(extracted.filename, extracted.rawText),
        });
        extractedJson = JSON.stringify(partial);
      }

      const doc = await prisma.sourceDocument.create({
        data: {
          resumeId: typeof resumeId === "string" && resumeId ? resumeId : null,
          filename: extracted.filename,
          mimeType: extracted.mimeType,
          rawText: extracted.rawText,
          extractedJson,
        },
      });
      results.push({ id: doc.id, filename: file.name, status: "ok" });
    } catch (err) {
      results.push({ id: "", filename: file.name, status: "error", error: errorMessage(err) });
    }
  }

  return jsonResponse({ results });
}
