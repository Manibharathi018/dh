import { NextFunction, Request, Response } from "express";
import { OrderStatus } from "../enums";
import { IllegalArgumentException } from "../exceptions/AppError";
import { DashboardService } from "../services/DashboardService";
import { ReportService } from "../services/ReportService";

export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly reportService: ReportService
  ) {}

  public getDashboardTotals = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.dashboardService.getTotals());
    } catch (err) {
      next(err);
    }
  };

  public getRecentOrders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const limitRaw = Number(req.query.limit ?? 5);
      const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.floor(limitRaw) : 5;
      res.status(200).json(await this.dashboardService.getRecentOrders(limit));
    } catch (err) {
      next(err);
    }
  };

  public getTodaySales = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.reportService.getTodaySales());
    } catch (err) {
      next(err);
    }
  };

  public getMonthlySales = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.reportService.getMonthlySales());
    } catch (err) {
      next(err);
    }
  };

  public getTotalRevenue = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.reportService.getTotalRevenue());
    } catch (err) {
      next(err);
    }
  };

  public getOrdersByStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const statusRaw = String(req.params.status ?? "").toUpperCase();
      if (!Object.values(OrderStatus).includes(statusRaw as OrderStatus)) {
        throw new IllegalArgumentException(`Invalid order status: ${statusRaw}`);
      }
      res.status(200).json(await this.reportService.getOrdersByStatus(statusRaw as OrderStatus));
    } catch (err) {
      next(err);
    }
  };

  public getOrdersBetween = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Support both Spring Boot param names (start, end) and frontend service names (startDate, endDate)
      const start = String(req.query.start ?? req.query.startDate ?? "");
      const end = String(req.query.end ?? req.query.endDate ?? "");
      if (!start || !end) {
        throw new IllegalArgumentException("start and end dates are required (YYYY-MM-DD)");
      }
      res.status(200).json(await this.reportService.getOrdersBetween(start, end));
    } catch (err) {
      next(err);
    }
  };
}
