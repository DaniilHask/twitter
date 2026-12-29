import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { MulterError } from "multer";
import { ApiError } from "../utils/ApiError.js";

function isApiError(err: unknown): err is ApiError {
  return (
    err instanceof ApiError ||
    (typeof err === "object" &&
      err !== null &&
      "statusCode" in err &&
      typeof (err as Record<string, unknown>).statusCode === "number")
  );
}

function getPgErrorCode(err: unknown): string | undefined {
  if (typeof err !== "object" || err === null) return undefined;
  const record = err as Record<string, unknown>;

  if (typeof record.code === "string") return record.code;

  const driverError = record.driverError;
  if (typeof driverError === "object" && driverError !== null) {
    const code = (driverError as Record<string, unknown>).code;
    if (typeof code === "string") return code;
  }

  const cause = record.cause;
  if (typeof cause === "object" && cause !== null) {
    const code = (cause as Record<string, unknown>).code;
    if (typeof code === "string") return code;
  }

  return undefined;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (isApiError(err)) {
    res.status(err.statusCode).json({ message: err.message });
    return;
  }

  if (err instanceof ZodError) {
    const errors = err.issues.map((i) => ({
      field: i.path.join("."),
      message: i.message,
    }));
    res.status(400).json({
      message: errors[0]?.message || "Data validation error",
      errors,
    });
    return;
  }

  if (err instanceof MulterError) {
    res.status(400).json({ message: err.message });
    return;
  }

  const pgCode = getPgErrorCode(err);

  if (pgCode === "22P02") {
    res.status(400).json({ message: "Invalid identifier or input format" });
    return;
  }

  if (pgCode === "23505") {
    res.status(409).json({ message: "Resource already exists" });
    return;
  }

  console.error("Unhandled error:", err);
  res.status(500).json({ message: "Internal server error" });
}