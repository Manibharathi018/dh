import { NextFunction, Request, Response } from "express";
import { Role } from "../enums";
import { IllegalArgumentException } from "../exceptions/AppError";
import { AdminUserService } from "../services/AdminUserService";
import { parsePositiveIntParam } from "./requestHelpers";

export class AdminUserController {
  constructor(private readonly adminUserService: AdminUserService) {}

  public getAllUsers = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.adminUserService.getAllUsers());
    } catch (err) {
      next(err);
    }
  };

  public updateUserRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = parsePositiveIntParam(req.params.userId, "userId");
      const roleRaw = String(req.query.role ?? "").toUpperCase();
      if (!Object.values(Role).includes(roleRaw as Role)) {
        throw new IllegalArgumentException(`Invalid role: ${roleRaw}`);
      }
      res.status(200).json(await this.adminUserService.updateUserRole(userId, roleRaw as Role));
    } catch (err) {
      next(err);
    }
  };

  public deleteUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = parsePositiveIntParam(req.params.userId, "userId");
      const result = await this.adminUserService.deleteUser(req.user?.userName, userId);
      res.status(result.status).send(result.body);
    } catch (err) {
      next(err);
    }
  };
}
