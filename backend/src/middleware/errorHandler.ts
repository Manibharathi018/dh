import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { ErrorResponse } from "../dto";
import { AppError } from "../exceptions/AppError";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const timestamp = new Date().toISOString();

  if (err instanceof AppError) {
    const body: ErrorResponse = {
      status: err.statusCode,
      message: err.message,
      timestamp,
    };
    res.status(err.statusCode).json(body);
    return;
  }

  if (err instanceof ZodError) {
    const message = err.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ");
    const body: ErrorResponse = {
      status: 400,
      message,
      timestamp,
    };
    res.status(400).json(body);
    return;
  }

  if (err instanceof SyntaxError && "body" in err) {
    const body: ErrorResponse = {
      status: 400,
      message: err.message,
      timestamp,
    };
    res.status(400).json(body);
    return;
  }

  const message = err instanceof Error ? err.message : "Internal Server Error";
  if (process.env.NODE_ENV !== "test") {
    console.error("[API ERROR 500]", err);
  }
  const body: ErrorResponse = {
    status: 500,
    message,
    timestamp,
  };
  res.status(500).json(body);
}
