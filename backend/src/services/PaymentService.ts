import { RazorpayGateway } from "../config/razorpay";
import {
  PaymentDTO,
  PaymentVerificationRequest,
  PaymentVerificationResponse,
} from "../dto";
import { OrderStatus, PaymentMethod, PaymentStatus, Role } from "../enums";
import {
  OrderNotFoundException,
  PaymentNotFoundException,
  UsernameNotFound,
} from "../exceptions/AppError";
import { PaymentMapper } from "../mappers";
import {
  IOrderRepository,
  IPaymentRepository,
  IProductRepository,
  ITransactionRunner,
  IUserRepository,
} from "../repositories/interfaces";

export class PaymentService {
  constructor(
    private readonly txRunner: ITransactionRunner,
    private readonly paymentRepository: IPaymentRepository,
    private readonly userRepository: IUserRepository,
    private readonly orderRepository: IOrderRepository,
    private readonly productRepository: IProductRepository,
    private readonly razorpayGateway: RazorpayGateway
  ) {}

  public async createPayment(orderId: number): Promise<PaymentDTO> {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw new OrderNotFoundException("Order not found");
    }

    const existing = order.payment ?? (await this.paymentRepository.findByOrderId(order.id));
    if (existing && existing.paymentStatus === PaymentStatus.PENDING && existing.razorPayOrderId) {
      return PaymentMapper.toPaymentDTO(existing);
    }

    const amountInPaise = Math.round(order.totalPrice * 100);
    const rpOrder = await this.razorpayGateway.createOrder(
      amountInPaise,
      `order_rcpt_${orderId}`,
      "INR"
    );

    const payment = await this.paymentRepository.create({
      orderId: order.id,
      paymentMethod: PaymentMethod.RAZORPAY,
      paymentStatus: PaymentStatus.PENDING,
      price: order.totalPrice,
      razorPayOrderId: rpOrder.id,
      razorPayPaymentId: null,
      razorPaySignature: null,
      createdAt: new Date().toISOString().slice(0, 10),
    });

    return PaymentMapper.toPaymentDTO(payment);
  }

  public async verifyPayment(
    request: PaymentVerificationRequest
  ): Promise<PaymentVerificationResponse> {
    return this.txRunner.withTransaction(async (tx) => {
      const payment = await this.paymentRepository.findByRazorPayOrderId(
        request.razorpayOrderId,
        tx
      );
      if (!payment) {
        throw new PaymentNotFoundException("Payment not found");
      }

      if (payment.paymentStatus === PaymentStatus.SUCCESS) {
        return {
          success: true,
          message: "Payment already verified successfully (idempotent response)",
          payment: PaymentMapper.toPaymentDTO(payment),
        };
      }
      if (payment.paymentStatus === PaymentStatus.FAILED) {
        return {
          success: false,
          message: "Payment already verified as failed (idempotent response)",
          payment: PaymentMapper.toPaymentDTO(payment),
        };
      }

      const verified = this.razorpayGateway.verifySignature(
        payment.razorPayOrderId || "",
        request.razorpayPaymentId,
        request.razorpaySignature
      );

      if (verified) {
        const updatedPayment = await this.paymentRepository.updateVerification(
          payment.id,
          PaymentStatus.SUCCESS,
          request.razorpayPaymentId,
          request.razorpaySignature,
          tx
        );

        if (payment.orderId != null) {
          const order = await this.orderRepository.findById(payment.orderId, tx);
          if (order) {
            for (const orderItem of order.orderItems ?? []) {
              const product = orderItem.product;
              const normalizedSize =
                product.hasDressSizes || product.hasShoeSizes
                  ? (orderItem.size ?? "").toUpperCase().trim()
                  : null;
              const rows = await this.productRepository.decreaseStock(
                product.id,
                orderItem.quantity,
                normalizedSize,
                tx
              );
              if (rows === 0) {
                throw new Error(
                  `Insufficient stock for product: ${product.name}${
                    orderItem.size ? ` (Size ${orderItem.size})` : ""
                  }`
                );
              }
            }
            await this.orderRepository.updateStatus(order.id, OrderStatus.ORDERED, tx);
          }
        }

        return {
          success: true,
          message: "Payment verified successfully",
          payment: PaymentMapper.toPaymentDTO(updatedPayment),
        };
      }

      const failedPayment = await this.paymentRepository.updateVerification(
        payment.id,
        PaymentStatus.FAILED,
        null,
        null,
        tx
      );
      if (payment.orderId != null) {
        await this.orderRepository.updateStatus(payment.orderId, OrderStatus.FAILED, tx);
      }

      return {
        success: false,
        message: "Payment verification failed",
        payment: PaymentMapper.toPaymentDTO(failedPayment),
      };
    });
  }

  public async markPaymentAndOrderAsFailed(razorpayOrderId: string): Promise<void> {
    if (!razorpayOrderId) return;
    await this.txRunner.withTransaction(async (tx) => {
      const payment = await this.paymentRepository.findByRazorPayOrderId(razorpayOrderId, tx);
      if (payment) {
        await this.paymentRepository.updateVerification(
          payment.id,
          PaymentStatus.FAILED,
          null,
          null,
          tx
        );
        if (payment.orderId != null) {
          await this.orderRepository.updateStatus(payment.orderId, OrderStatus.FAILED, tx);
        }
      }
    });
  }

  public async getPaymentById(userName: string, paymentId: number): Promise<PaymentDTO> {
    const user = await this.userRepository.findByUserName(userName);
    if (!user) throw new UsernameNotFound("User not found");

    const payment = await this.paymentRepository.findById(paymentId);
    if (!payment) throw new PaymentNotFoundException("Payment not found");

    if (payment.orderId != null) {
      const order = await this.orderRepository.findById(payment.orderId);
      if (order && order.userId !== user.id && user.role !== Role.ADMIN) {
        throw new Error("You are not authorized to view this payment");
      }
    }
    return PaymentMapper.toPaymentDTO(payment);
  }

  public async getMyPayments(userName: string): Promise<PaymentDTO[]> {
    const user = await this.userRepository.findByUserName(userName);
    if (!user) throw new UsernameNotFound("User not found");
    const payments = await this.paymentRepository.findByUserId(user.id);
    return payments.map(PaymentMapper.toPaymentDTO);
  }

  public async getPaymentByOrderId(userName: string, orderId: number): Promise<PaymentDTO> {
    const user = await this.userRepository.findByUserName(userName);
    if (!user) throw new UsernameNotFound("User not found");

    const order = await this.orderRepository.findById(orderId);
    if (!order) throw new OrderNotFoundException("Order not found");

    if (order.userId !== user.id && user.role !== Role.ADMIN) {
      throw new Error("You are not authorized to view this payment");
    }

    const payment = order.payment ?? (await this.paymentRepository.findByOrderId(order.id));
    if (!payment) throw new PaymentNotFoundException("Payment not found for this order");

    return PaymentMapper.toPaymentDTO(payment);
  }

  public async refundPayment(razorpayPaymentId: string, amountInRupees: number): Promise<boolean> {
    return this.razorpayGateway.refundPayment(razorpayPaymentId, Math.round(amountInRupees * 100));
  }
}
