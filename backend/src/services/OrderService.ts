import { RazorpayGateway } from "../config/razorpay";
import { OrderDTO, PageResponse } from "../dto";
import { OrderStatus, PaymentStatus, Role } from "../enums";
import {
  AddressException,
  CartNotFoundException,
  IllegalArgumentException,
  OrderNotFoundException,
  UsernameNotFound,
} from "../exceptions/AppError";
import { OrderMapper, toPageResponse } from "../mappers";
import {
  IAddressRepository,
  ICartRepository,
  IOrderRepository,
  IPaymentRepository,
  IProductRepository,
  ITransactionRunner,
  IUserRepository,
  PageableQuery,
} from "../repositories/interfaces";
import { resolveAvailableStock, restoreProductStock } from "./stockHelper";

export class OrderService {
  constructor(
    private readonly txRunner: ITransactionRunner,
    private readonly userRepository: IUserRepository,
    private readonly orderRepository: IOrderRepository,
    private readonly productRepository: IProductRepository,
    private readonly addressRepository: IAddressRepository,
    private readonly cartRepository: ICartRepository,
    private readonly paymentRepository: IPaymentRepository,
    private readonly razorpayGateway: RazorpayGateway
  ) {}

  public async placeOrder(userName: string | undefined, addressId: number): Promise<OrderDTO> {
    if (!userName) {
      throw new UsernameNotFound("User not logged in");
    }

    const order = await this.txRunner.withTransaction(async (tx) => {
      const user = await this.userRepository.findByUserName(userName, tx);
      if (!user) {
        throw new UsernameNotFound("User not logged in");
      }

      const cart = await this.cartRepository.findByUserId(user.id, tx);
      if (!cart) {
        throw new CartNotFoundException("Cart not found");
      }

      const address = await this.addressRepository.findById(addressId, tx);
      if (!address) {
        throw new AddressException("Address not found");
      }
      if (address.userId !== user.id) {
        throw new AddressException("You are not authorized to use this address");
      }

      const cartItems = cart.items ?? [];
      if (cartItems.length === 0) {
        throw new IllegalArgumentException("Cart is empty");
      }
      // Verify stock before creating PENDING order (stock is deducted on payment verification)
      for (const cartItem of cartItems) {
        const product = cartItem.product;
        const { available } = resolveAvailableStock(
          product,
          cartItem.size,
          (msg) => new IllegalArgumentException(`${msg}: ${product.name}`)
        );
        if (available < cartItem.quantity) {
          throw new IllegalArgumentException(
            cartItem.size
              ? `Insufficient stock for product ${product.name} (Size ${cartItem.size})`
              : `Product out of stock: ${product.name}`
          );
        }
      }

      return this.orderRepository.create(
        {
          totalPrice: cart.totalAmount,
          numberOfItems: cart.numberOfProducts,
          orderStatus: OrderStatus.PENDING,
          userId: user.id,
          shippingDoorNumber: address.doorNumber,
          shippingStreet: address.street,
          shippingCity: address.city,
          shippingDistrict: address.district,
          shippingState: address.state,
          shippingPinCode: address.pinCode,
          placedAt: new Date(),
        },
        cartItems.map((ci) => ({
          productId: ci.productId,
          quantity: ci.quantity,
          size: ci.size,
          price: ci.price,
        })),
        tx
      );
    });

    return OrderMapper.toOrderDTO(order);
  }

  public async getOrder(userName: string | undefined, id: number): Promise<OrderDTO> {
    if (!userName) throw new UsernameNotFound("User not logged in");
    const currentUser = await this.userRepository.findByUserName(userName);
    if (!currentUser) throw new UsernameNotFound("User not logged in");

    const order = await this.orderRepository.findById(id);
    if (!order) throw new OrderNotFoundException("Order id not found");

    const isOwner = order.userId != null && order.userId === currentUser.id;
    if (!isOwner && currentUser.role !== Role.ADMIN) {
      throw new Error("You are not authorized to view this order");
    }

    return OrderMapper.toOrderDTO(order);
  }

  public async getMyOrders(userName: string | undefined): Promise<OrderDTO[]> {
    if (!userName) throw new UsernameNotFound("user not logged in");
    const user = await this.userRepository.findByUserName(userName);
    if (!user) throw new UsernameNotFound("User not found");

    const orders = await this.orderRepository.findByUserIdOrderByPlacedAtDesc(user.id);
    return orders.map(OrderMapper.toOrderDTO);
  }

  public async getAllOrders(pageable: PageableQuery): Promise<PageResponse<OrderDTO>> {
    const { content, totalElements } = await this.orderRepository.findAllPaged(pageable);
    return toPageResponse(
      content.map(OrderMapper.toOrderDTO),
      pageable.page,
      pageable.size,
      totalElements,
      true
    );
  }

  public async updateOrderStatus(id: number, status: OrderStatus): Promise<OrderDTO> {
    const updatedOrder = await this.txRunner.withTransaction(async (tx) => {
      const order = await this.orderRepository.findById(id, tx);
      if (!order) throw new OrderNotFoundException("Order not found");

      const oldStatus = order.orderStatus;
      await this.orderRepository.updateStatus(id, status, tx);

      if (
        (status === OrderStatus.CANCELLED || status === OrderStatus.FAILED) &&
        oldStatus === OrderStatus.ORDERED
      ) {
        for (const orderItem of order.orderItems ?? []) {
          await restoreProductStock(
            this.productRepository,
            orderItem.product,
            orderItem.size,
            orderItem.quantity,
            tx
          );
        }
      }

      const refreshed = await this.orderRepository.findById(id, tx);
      return refreshed!;
    });

    return OrderMapper.toOrderDTO(updatedOrder);
  }

  public async cancelOrder(userName: string | undefined, id: number): Promise<OrderDTO> {
    if (!userName) throw new UsernameNotFound("User not logged in");
    const currentUser = await this.userRepository.findByUserName(userName);
    if (!currentUser) throw new UsernameNotFound("User not logged in");

    const cancelledOrder = await this.txRunner.withTransaction(async (tx) => {
      const order = await this.orderRepository.findById(id, tx);
      if (!order) throw new OrderNotFoundException("Order not found");

      const isOwner = order.userId != null && order.userId === currentUser.id;
      if (!isOwner && currentUser.role !== Role.ADMIN) {
        throw new Error("You are not authorized to cancel this order");
      }

      const oldStatus = order.orderStatus;
      if (oldStatus === OrderStatus.CANCELLED || oldStatus === OrderStatus.FAILED) {
        throw new Error("Order is already cancelled or failed");
      }
      if (oldStatus === OrderStatus.DISPATCHED) {
        throw new Error("Cannot cancel an order that has already been dispatched");
      }

      if (oldStatus === OrderStatus.ORDERED) {
        const payment = order.payment ?? (await this.paymentRepository.findByOrderId(order.id, tx));
        if (!payment) throw new Error("Payment not found for order");
        if (payment.paymentStatus === PaymentStatus.REFUNDED) {
          throw new Error("Payment already refunded");
        }
        if (payment.paymentStatus !== PaymentStatus.SUCCESS) {
          throw new Error("Payment was not successful, cannot refund");
        }
        if (!payment.razorPayPaymentId) {
          throw new Error("Razorpay payment ID missing");
        }

        const amountInPaise = Math.round(payment.price * 100);
        const refunded = await this.razorpayGateway.refundPayment(
          payment.razorPayPaymentId,
          amountInPaise
        );
        if (!refunded) {
          throw new Error("Failed to process Razorpay refund. Order cancellation aborted.");
        }

        await this.paymentRepository.updateVerification(
          payment.id,
          PaymentStatus.REFUNDED,
          null,
          null,
          tx
        );

        for (const orderItem of order.orderItems ?? []) {
          await restoreProductStock(
            this.productRepository,
            orderItem.product,
            orderItem.size,
            orderItem.quantity,
            tx
          );
        }
      }

      await this.orderRepository.updateStatus(id, OrderStatus.CANCELLED, tx);
      const refreshed = await this.orderRepository.findById(id, tx);
      return refreshed!;
    });

    return OrderMapper.toOrderDTO(cancelledOrder);
  }

  public async deleteOrder(userName: string | undefined, id: number): Promise<void> {
    if (!userName) throw new UsernameNotFound("User not logged in");
    const currentUser = await this.userRepository.findByUserName(userName);
    if (!currentUser) throw new UsernameNotFound("User not logged in");

    const order = await this.orderRepository.findById(id);
    if (!order) throw new OrderNotFoundException("Order not found");

    const isOwner = order.userId != null && order.userId === currentUser.id;
    if (!isOwner && currentUser.role !== Role.ADMIN) {
      throw new Error("You are not authorized to delete this order");
    }

    if (
      order.orderStatus === OrderStatus.ORDERED ||
      order.orderStatus === OrderStatus.DISPATCHED
    ) {
      throw new Error(
        "Cannot delete active paid or dispatched orders. Cancel or refund them first."
      );
    }

    await this.orderRepository.deleteById(id);
  }
}
