import { NextFunction, Request, Response } from "express";
import { Role } from "../enums";
import { AccessDeniedException, UnauthorizedException } from "../exceptions/AppError";

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new UnauthorizedException("User not logged in"));
    return;
  }
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new UnauthorizedException("User not logged in"));
    return;
  }
  if (req.user.role !== Role.ADMIN) {
    next(new AccessDeniedException("You do not have permission to access this resource"));
    return;
  }
  next();
}
