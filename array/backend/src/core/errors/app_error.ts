export type ErrorCode =
  | "validation_failed"
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "internal_error";

export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details: unknown;

  constructor(status: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const validation_error = (message: string, details?: unknown) =>
  new AppError(400, "validation_failed", message, details);

export const unauthenticated_error = (message = "login required") =>
  new AppError(401, "unauthenticated", message);

export const forbidden_error = (message = "not allowed") =>
  new AppError(403, "forbidden", message);

export const not_found_error = (message = "not found") =>
  new AppError(404, "not_found", message);

export const conflict_error = (message: string, details?: unknown) =>
  new AppError(409, "conflict", message, details);

/** every error response uses this shape. */
export interface ErrorBody {
  error: { code: ErrorCode; message: string; details?: unknown };
}
