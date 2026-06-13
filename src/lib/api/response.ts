import { NextResponse } from "next/server";

export type ApiErrorBody = {
  error: string;
};

export function jsonResponse<T>(body: T, init?: ResponseInit) {
  return NextResponse.json(body, init);
}

export function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : String(err);
}

export function apiError(message: string, status: number) {
  return jsonResponse<ApiErrorBody>({ error: message }, { status });
}

export function badRequest(message: string) {
  return apiError(message, 400);
}

export function notFound(message: string) {
  return apiError(message, 404);
}

export function apiOk<T extends Record<string, unknown>>(data?: T) {
  return jsonResponse(data ? { ok: true, ...data } : { ok: true });
}
