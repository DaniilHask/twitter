import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { ApiError } from "../utils/ApiError.js";

const uuidSchema = z.string().uuid();

export function validateUuidParam(paramName = "id") {
  return (req: Request, _res: Response, next: NextFunction) => {
    const rawValue = req.params[paramName];
    const parsed = uuidSchema.safeParse(rawValue);

    if (!parsed.success) {
      return next(ApiError.badRequest(`Invalid ${paramName} format`));
    }

    next();
  };
}