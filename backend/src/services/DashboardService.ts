import { DashboardTotalsDTO, OrderDTO } from "../dto";
import { OrderStatus } from "../enums";
import { OrderMapper } from "../mappers";
import { IOrderRepository, IProductRepository } from "../repositories/interfaces";

export class DashboardService {
  constructor(
    private readonly productRepository: IProductRepository,
    private readonly orderRepository: IOrderRepository
  ) {}

  public async getTotals(): Promise<DashboardTotalsDTO> {
    const [
      totalProducts,
      totalOrders,
      pendingOrders,
      confirmedOrders,
      deliveredOrders,
      cancelledOrders,
      orderedRev,
      dispatchedRev,
    ] = await Promise.all([
      this.productRepository.countAll(),
      this.orderRepository.countAll(),
      this.orderRepository.countByOrderStatus(OrderStatus.PENDING),
      this.orderRepository.countByOrderStatus(OrderStatus.ORDERED),
      this.orderRepository.countByOrderStatus(OrderStatus.DISPATCHED),
      this.orderRepository.countByOrderStatus(OrderStatus.CANCELLED),
      this.orderRepository.sumTotalPriceByOrderStatus(OrderStatus.ORDERED),
      this.orderRepository.sumTotalPriceByOrderStatus(OrderStatus.DISPATCHED),
    ]);

    return {
      totalProducts,
      totalOrders,
      pendingOrders,
      confirmedOrders,
      deliveredOrders,
      cancelledOrders,
      totalRevenue: (orderedRev || 0) + (dispatchedRev || 0),
    };
  }

  public async getRecentOrders(limit: number): Promise<OrderDTO[]> {
    const orders = await this.orderRepository.findRecent(limit);
    return orders.map(OrderMapper.toOrderDTO);
  }
}
