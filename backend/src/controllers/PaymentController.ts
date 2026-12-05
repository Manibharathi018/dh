import { NextFunction, Request, Response } from "express";
import { PaymentVerificationRequest } from "../dto";
import { PaymentService } from "../services/PaymentService";
import { parsePositiveIntParam } from "./requestHelpers";

export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  public createPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orderId = parsePositiveIntParam(req.query.orderId, "orderId");
      const payment = await this.paymentService.createPayment(orderId);
      res.status(200).json(payment);
    } catch (err) {
      next(err);
    }
  };

  public verifyPayment = async (req: Request, res: Response): Promise<void> => {
    const body = (req.body || {}) as PaymentVerificationRequest;
    try {
      const response = await this.paymentService.verifyPayment(body);
      res.status(200).json(response);
    } catch (err) {
      await this.paymentService.markPaymentAndOrderAsFailed(body.razorpayOrderId);
      res.status(200).json({
        success: false,
        message: err instanceof Error ? err.message : "Payment verification failed",
      });
    }
  };

  public getPaymentById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const paymentId = parsePositiveIntParam(req.params.paymentId, "paymentId");
      const payment = await this.paymentService.getPaymentById(req.user!.userName, paymentId);
      res.status(200).json(payment);
    } catch (err) {
      next(err);
    }
  };

  public getMyPayments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const payments = await this.paymentService.getMyPayments(req.user!.userName);
      res.status(200).json(payments);
    } catch (err) {
      next(err);
    }
  };

  public getPaymentByOrderId = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orderId = parsePositiveIntParam(req.params.orderId, "orderId");
      const payment = await this.paymentService.getPaymentByOrderId(req.user!.userName, orderId);
      res.status(200).json(payment);
    } catch (err) {
      next(err);
    }
  };
}
