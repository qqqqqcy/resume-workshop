// 简历内条目寻址："work[2]"、"projects[0]"、"basics.summary"、"skills[1]" 等。
// 支持的语法：以 . 分隔的段，每段可带一个 [index]。

type Segment = { key: string; index?: number };

const SEG_RE = /^([A-Za-z_$][\w$]*)(?:\[(\d+)\])?$/;

export function parsePath(path: string): Segment[] {
  return path.split(".").map((part) => {
    const m = SEG_RE.exec(part);
    if (!m) throw new Error(`非法路径段：${part}（完整路径：${path}）`);
    return { key: m[1], ...(m[2] !== undefined && { index: Number(m[2]) }) };
  });
}

export function getAtPath(obj: unknown, path: string): unknown {
  let cur: unknown = obj;
  for (const seg of parsePath(path)) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[seg.key];
    if (seg.index !== undefined) {
      if (!Array.isArray(cur)) return undefined;
      cur = cur[seg.index];
    }
  }
  return cur;
}

// 返回深拷贝后的新对象，不修改原对象
export function setAtPath<T>(obj: T, path: string, value: unknown): T {
  const clone = structuredClone(obj);
  const segments = parsePath(path);
  let cur: unknown = clone;

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const isLast = i === segments.length - 1;
    const container = cur as Record<string, unknown>;

    if (seg.index !== undefined) {
      const arr = container[seg.key];
      if (!Array.isArray(arr) || seg.index >= arr.length) {
        throw new Error(`路径不存在：${path}（${seg.key}[${seg.index}] 越界或非数组）`);
      }
      if (isLast) arr[seg.index] = value;
      else cur = arr[seg.index];
    } else {
      if (isLast) container[seg.key] = value;
      else {
        if (container[seg.key] == null || typeof container[seg.key] !== "object") {
          throw new Error(`路径不存在：${path}（${seg.key} 不是对象）`);
        }
        cur = container[seg.key];
      }
    }
  }
  return clone;
}
