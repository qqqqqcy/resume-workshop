export type ClaimGateResult = {
  blocked: boolean;
  reason?: string;
};

const NUMBER_RE = /\d+(?:\.\d+)?\s*(?:%|％|倍|万|亿|k|K|w|W|ms|秒|人|条|次|个|页|QPS|qps|元|美元|美金|年|个月)?/g;
const TECH_RE = /\b(?:React|Vue|Angular|Next\.js|Node\.js|Python|Java|Go|Rust|TypeScript|JavaScript|Kubernetes|Docker|Kafka|Redis|MySQL|PostgreSQL|LLM|RAG|Agent|LangChain|Prisma|AWS|GCP|Azure)\b/g;
const ROLE_RE = /主导|负责人|架构|带领|管理\s*\d+|Owner|Lead|Architect/gi;

function tokens(text: string, re: RegExp): Set<string> {
  return new Set(text.match(re) ?? []);
}

function added(before: string, after: string, re: RegExp): string[] {
  const a = tokens(before, re);
  return [...tokens(after, re)].filter((x) => !a.has(x));
}

export function checkClaimDiff(beforeValue: unknown, afterValue: unknown): ClaimGateResult {
  const before = JSON.stringify(beforeValue ?? "");
  const after = JSON.stringify(afterValue ?? "");
  const newNumbers = added(before, after, NUMBER_RE);
  if (newNumbers.length > 0) {
    return { blocked: true, reason: `疑似新增数字指标：${newNumbers.join("、")}` };
  }
  const newTech = added(before, after, TECH_RE);
  if (newTech.length > 0) {
    return { blocked: true, reason: `疑似新增技术名词：${newTech.join("、")}` };
  }
  const newRole = added(before, after, ROLE_RE);
  if (newRole.length > 0) {
    return { blocked: true, reason: `疑似夸大职责深度：${newRole.join("、")}` };
  }
  return { blocked: false };
}
