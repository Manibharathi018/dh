import { Request } from "express";
import { IllegalArgumentException } from "../exceptions/AppError";
import { PageableQuery } from "../repositories/interfaces";

export function parsePageable(req: Request, defaultSize = 20): PageableQuery {
  const pageRaw = Number(req.query.page ?? 0);
  const sizeRaw = Number(req.query.size ?? defaultSize);
  const page = Number.isFinite(pageRaw) && pageRaw >= 0 ? Math.floor(pageRaw) : 0;
  const size = Number.isFinite(sizeRaw) && sizeRaw > 0 ? Math.floor(sizeRaw) : defaultSize;
  const sort = typeof req.query.sort === "string" ? req.query.sort : undefined;
  return { page, size, sort };
}

export function parsePositiveIntParam(raw: unknown, label: string): number {
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new IllegalArgumentException(`Invalid ${label}`);
  }
  return Math.floor(value);
}

export function parseRequiredStringQuery(raw: unknown, label: string): string {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new IllegalArgumentException(`${label} is required`);
  }
  return raw;
}
