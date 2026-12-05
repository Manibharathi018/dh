import { OrderDTO } from "../dto";
import { OrderStatus, PaymentStatus, Role } from "../enums";
import { OrderNotFoundException } from "../exceptions/AppError";
import { OrderMapper } from "../mappers";
import {
  IOrderRepository,
  IPaymentRepository,
  IProductRepository,
  ITransactionRunner,
  IUserRepository,
} from "../repositories/interfaces";
import { PaymentService } from "./PaymentService";
import { restoreProductStock } from "./stockHelper";

export interface RefundResult {
  status: number;
  body: OrderDTO | string;
}

export class AdminOrderService {
  constructor(
    private readonly txRunner: ITransactionRunner,
    private readonly orderRepository: IOrderRepository,
    private readonly paymentRepository: IPaymentRepository,
    private readonly productRepository: IProductRepository,
    private readonly userRepository: IUserRepository,
    private readonly paymentService: PaymentService
  ) {}

  public async refundOrder(currentUserName: string | undefined, orderId: number): Promise<RefundResult> {
    if (!currentUserName) {
      return { status: 401, body: "User not logged in" };
    }
    const currentUser = await this.userRepository.findByUserName(currentUserName);
    if (!currentUser) {
      return { status: 401, body: "User not logged in" };
    }
    if (currentUser.role !== Role.ADMIN) {
      return { status: 403, body: "Only admin can issue refunds" };
    }

    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw new OrderNotFoundException("Order not found");
    }

    const payment = order.payment ?? (await this.paymentRepository.findByOrderId(order.id));
    if (!payment) {
      return { status: 400, body: "Payment record not found for this order" };
    }
    if (payment.paymentStatus === PaymentStatus.REFUNDED) {
      return { status: 400, body: "Order is already refunded" };
    }
    if (payment.paymentStatus !== PaymentStatus.SUCCESS) {
      return { status: 400, body: "Cannot refund an order with unsuccessful payment status" };
    }

    const refundSuccess = await this.paymentService.refundPayment(
      payment.razorPayPaymentId || "",
      payment.price
    );
    if (!refundSuccess) {
      return { status: 500, body: "Razorpay refund API call failed" };
    }

    const updatedOrder = await this.txRunner.withTransaction(async (tx) => {
      await this.paymentRepository.updateVerification(
        payment.id,
        PaymentStatus.REFUNDED,
        null,
        null,
        tx
      );
      await this.orderRepository.updateStatus(order.id, OrderStatus.CANCELLED, tx);

      for (const orderItem of order.orderItems ?? []) {
        await restoreProductStock(
          this.productRepository,
          orderItem.product,
          orderItem.size,
          orderItem.quantity,
          tx
        );
      }

      const refreshed = await this.orderRepository.findById(order.id, tx);
      return refreshed!;
    });

    return { status: 200, body: OrderMapper.toOrderDTO(updatedOrder) };
  }
}
