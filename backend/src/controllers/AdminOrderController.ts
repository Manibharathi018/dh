import { NextFunction, Request, Response } from "express";
import { AdminOrderService } from "../services/AdminOrderService";
import { parsePositiveIntParam } from "./requestHelpers";

export class AdminOrderController {
  constructor(private readonly adminOrderService: AdminOrderService) {}

  public refundOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orderId = parsePositiveIntParam(req.params.orderId, "orderId");
      const result = await this.adminOrderService.refundOrder(req.user?.userName, orderId);
      if (typeof result.body === "string") {
        res.status(result.status).send(result.body);
      } else {
        res.status(result.status).json(result.body);
      }
    } catch (err) {
      next(err);
    }
  };
}
