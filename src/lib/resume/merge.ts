import { z } from "zod";
import { runPiSubmitTask, type PiTaskProgress } from "@/lib/pi/structured";
import { resumeSchema, type JsonResume } from "@/lib/resume/schema";
import { MERGE_SYSTEM, mergePrompt } from "@/lib/prompts/merge";

export type MergeConflict = { field: string; candidates: string[]; chosen: string; reason: string };

export const mergeResultSchema = z.object({
  resume: resumeSchema,
  conflicts: z
    .array(
      z.object({
        field: z.string(),
        candidates: z.array(z.string()),
        chosen: z.string(),
        reason: z.string(),
      })
    )
    .optional(),
});

// 把多份已抽取的 partial JSON Resume 合并为一份；单份直接返回，多份走模型合并。
export async function mergeDocuments(
  docs: Array<{ filename: string; json: string }>,
  onProgress?: PiTaskProgress
): Promise<{ resume: JsonResume; conflicts: MergeConflict[] }> {
  if (docs.length === 0) throw new Error("没有可合并的抽取结果");
  if (docs.length === 1) {
    return { resume: resumeSchema.parse(JSON.parse(docs[0].json)), conflicts: [] };
  }
  const { data } = await runPiSubmitTask({
    taskName: "合并简历材料",
    submitToolName: "submit_resume_merge",
    schema: mergeResultSchema,
    system: MERGE_SYSTEM,
    prompt: mergePrompt(docs),
    onProgress,
  });
  return { resume: data.resume, conflicts: data.conflicts ?? [] };
}
