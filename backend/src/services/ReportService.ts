import { OrderDTO } from "../dto";
import { OrderStatus } from "../enums";
import { IllegalArgumentException } from "../exceptions/AppError";
import { OrderMapper } from "../mappers";
import { IOrderRepository } from "../repositories/interfaces";

export class ReportService {
  constructor(private readonly orderRepository: IOrderRepository) {}

  public async getTodaySales(): Promise<number> {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);

    const [orderedSales, dispatchedSales] = await Promise.all([
      this.orderRepository.sumTotalPriceByOrderStatusAndPlacedAtBetween(
        OrderStatus.ORDERED,
        start,
        end
      ),
      this.orderRepository.sumTotalPriceByOrderStatusAndPlacedAtBetween(
        OrderStatus.DISPATCHED,
        start,
        end
      ),
    ]);
    return (orderedSales || 0) + (dispatchedSales || 0);
  }

  public async getMonthlySales(): Promise<number> {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);

    const [orderedSales, dispatchedSales] = await Promise.all([
      this.orderRepository.sumTotalPriceByOrderStatusAndPlacedAtBetween(
        OrderStatus.ORDERED,
        start,
        end
      ),
      this.orderRepository.sumTotalPriceByOrderStatusAndPlacedAtBetween(
        OrderStatus.DISPATCHED,
        start,
        end
      ),
    ]);
    return (orderedSales || 0) + (dispatchedSales || 0);
  }

  public async getTotalRevenue(): Promise<number> {
    const [orderedRev, dispatchedRev] = await Promise.all([
      this.orderRepository.sumTotalPriceByOrderStatus(OrderStatus.ORDERED),
      this.orderRepository.sumTotalPriceByOrderStatus(OrderStatus.DISPATCHED),
    ]);
    return (orderedRev || 0) + (dispatchedRev || 0);
  }

  public async getOrdersByStatus(status: OrderStatus): Promise<OrderDTO[]> {
    const orders = await this.orderRepository.findByOrderStatus(status);
    return orders.map(OrderMapper.toOrderDTO);
  }

  public async getOrdersBetween(startDateStr: string, endDateStr: string): Promise<OrderDTO[]> {
    const start = new Date(`${startDateStr}T00:00:00.000Z`);
    const end = new Date(`${endDateStr}T23:59:59.999Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new IllegalArgumentException("Invalid date format. Expected YYYY-MM-DD");
    }
    const orders = await this.orderRepository.findByPlacedAtBetween(start, end);
    return orders.map(OrderMapper.toOrderDTO);
  }
}
