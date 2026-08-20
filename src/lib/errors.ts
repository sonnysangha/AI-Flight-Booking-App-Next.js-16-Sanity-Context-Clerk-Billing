import { ZodError } from "zod";

import type { ApiErrorBody, ApiErrorCode } from "@/lib/types";

export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ApiErrorCode, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function isSanityConflict(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as {
    statusCode?: number;
    status?: number;
    response?: { statusCode?: number; status?: number };
  };
  return (
    candidate.statusCode === 409 ||
    candidate.status === 409 ||
    candidate.response?.statusCode === 409 ||
    candidate.response?.status === 409
  );
}

export function toErrorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    const body: ApiErrorBody = {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    };
    return Response.json(body, { status: error.status });
  }

  if (error instanceof ZodError) {
    const body: ApiErrorBody = {
      error: {
        code: "BAD_REQUEST",
        message: "The request did not match the expected shape.",
        details: error.flatten(),
      },
    };
    return Response.json(body, { status: 400 });
  }

  console.error("Unhandled flight booking error", error);
  const body: ApiErrorBody = {
    error: {
      code: "INTERNAL_ERROR",
      message: "Something went wrong while processing the request.",
    },
  };
  return Response.json(body, { status: 500 });
}

