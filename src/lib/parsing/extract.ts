import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";
import { resumeSchema, type JsonResume } from "@/lib/resume/schema";

// 单文件文本上限：抽取按文件分次调用，控制单次 token 体量
const MAX_FILE_CHARS = 30_000;

export type ExtractedFile = {
  filename: string;
  mimeType: string;
  rawText: string;
  // .json 文件若已是合法 JSON Resume，直接旁路 LLM
  directJson?: JsonResume;
};

export async function fileToText(filename: string, mimeType: string, bytes: Buffer): Promise<ExtractedFile> {
  const ext = filename.toLowerCase().split(".").pop() ?? "";

  if (ext === "pdf") {
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const { text } = await extractText(pdf, { mergePages: true });
    return { filename, mimeType, rawText: text.slice(0, MAX_FILE_CHARS) };
  }

  if (ext === "docx" || ext === "doc") {
    const { value } = await mammoth.extractRawText({ buffer: bytes });
    return { filename, mimeType, rawText: value.slice(0, MAX_FILE_CHARS) };
  }

  const text = bytes.toString("utf8");

  if (ext === "json") {
    try {
      const parsed = resumeSchema.safeParse(JSON.parse(text));
      // 至少要有 basics 或 work 才视为有效 JSON Resume，否则当普通文本走 LLM
      if (parsed.success && (parsed.data.basics || parsed.data.work)) {
        return { filename, mimeType, rawText: text.slice(0, MAX_FILE_CHARS), directJson: parsed.data };
      }
    } catch {
      // 非法 JSON，按纯文本处理
    }
  }

  // md / txt / 其他文本
  return { filename, mimeType, rawText: text.slice(0, MAX_FILE_CHARS) };
}
