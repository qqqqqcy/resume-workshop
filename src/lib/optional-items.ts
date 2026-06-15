export function normalizeOptionalItems(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item ?? "").trim()).filter(Boolean);
  }

  if (typeof value !== "string") return [];
  const trimmed = value.trim();
  if (!trimmed) return [];

  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) return normalizeOptionalItems(parsed);
  } catch {
    // Legacy free text stays as one item instead of being split unexpectedly.
  }

  return [trimmed];
}

export function serializeOptionalItems(value: unknown): string | null {
  const items = normalizeOptionalItems(value);
  return items.length > 0 ? JSON.stringify(items) : null;
}

export function parseOptionalItems(value: string | null | undefined): string[] {
  return normalizeOptionalItems(value ?? "");
}

export function optionalItemsToText(value: unknown): string {
  return normalizeOptionalItems(value).join("\n");
}
