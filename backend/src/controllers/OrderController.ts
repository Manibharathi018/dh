import { NextFunction, Request, Response } from "express";
import { OrderStatus } from "../enums";
import { IllegalArgumentException } from "../exceptions/AppError";
import { OrderService } from "../services/OrderService";
import { parsePageable, parsePositiveIntParam } from "./requestHelpers";

export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  public placeOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const addressId = parsePositiveIntParam(req.query.addressId, "addressId");
      const order = await this.orderService.placeOrder(req.user?.userName, addressId);
      res.status(200).json(order);
    } catch (err) {
      next(err);
    }
  };

  public getOrderById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      const order = await this.orderService.getOrder(req.user?.userName, id);
      res.status(200).json(order);
    } catch (err) {
      next(err);
    }
  };

  public getMyOrders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orders = await this.orderService.getMyOrders(req.user?.userName);
      res.status(200).json(orders);
    } catch (err) {
      next(err);
    }
  };

  public getAllOrders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pageable = parsePageable(req);
      const page = await this.orderService.getAllOrders(pageable);
      res.status(200).json(page);
    } catch (err) {
      next(err);
    }
  };

  public updateOrderStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      const statusRaw = String(req.query.status ?? "").toUpperCase();
      if (!Object.values(OrderStatus).includes(statusRaw as OrderStatus)) {
        throw new IllegalArgumentException(`Invalid order status: ${statusRaw}`);
      }
      const order = await this.orderService.updateOrderStatus(id, statusRaw as OrderStatus);
      res.status(200).json(order);
    } catch (err) {
      next(err);
    }
  };

  public cancelOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      const order = await this.orderService.cancelOrder(req.user?.userName, id);
      res.status(200).json(order);
    } catch (err) {
      next(err);
    }
  };

  public deleteOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      await this.orderService.deleteOrder(req.user?.userName, id);
      res.status(200).send("Order deleted successfully");
    } catch (err) {
      next(err);
    }
  };
}
