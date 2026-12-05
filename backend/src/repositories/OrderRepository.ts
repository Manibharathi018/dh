import { DbClient } from "../config/database";
import { OrderStatus } from "../enums";
import { OrderEntity, OrderItemEntity } from "../models";
import { IOrderRepository, PageableQuery } from "./interfaces";
import {
  mapOrderItemWithProductRow,
  mapOrderRow,
  mapPaymentRow,
  mapUserRow,
  toNum,
} from "./rowMappers";

const ORDER_ITEMS_SELECT = `
  SELECT
    oi.id AS oi_id, oi.product_id AS oi_product_id, oi.order_items AS oi_order_items,
    oi.quantity AS oi_quantity, oi.size AS oi_size, oi.price AS oi_price,
    p.id AS p_id, p.name AS p_name, p.price AS p_price, p.discount_percentage AS p_discount_percentage,
    p.images AS p_images, p.description AS p_description, p.quantity AS p_quantity,
    p.is_active AS p_is_active, p.category_id AS p_category_id, c.name AS category_name,
    p.featured AS p_featured, p.has_dress_sizes AS p_has_dress_sizes, p.has_shoe_sizes AS p_has_shoe_sizes,
    p.size_s_quantity AS p_size_s_quantity, p.size_m_quantity AS p_size_m_quantity,
    p.size_l_quantity AS p_size_l_quantity, p.size_xl_quantity AS p_size_xl_quantity,
    p.size_xxl_quantity AS p_size_xxl_quantity, p.size_3xl_quantity AS p_size_3xl_quantity,
    p.size_4xl_quantity AS p_size_4xl_quantity, p.size_7_quantity AS p_size_7_quantity,
    p.size_8_quantity AS p_size_8_quantity, p.size_9_quantity AS p_size_9_quantity,
    p.size_10_quantity AS p_size_10_quantity, p.size_11_quantity AS p_size_11_quantity,
    p.size_12_quantity AS p_size_12_quantity, p.size_13_quantity AS p_size_13_quantity,
    p.brand AS p_brand, p.created_at AS p_created_at
  FROM order_item oi
  JOIN product p ON oi.product_id = p.id
  LEFT JOIN category c ON p.category_id = c.id
  WHERE oi.order_items = ANY($1::bigint[])
  ORDER BY oi.id ASC
`;

export class PgOrderRepository implements IOrderRepository {
  constructor(private readonly db: DbClient) {}

  private conn(tx?: DbClient): DbClient {
    return tx ?? this.db;
  }

  private async hydrateOrders(orders: OrderEntity[], tx?: DbClient): Promise<OrderEntity[]> {
    if (orders.length === 0) return [];
    const orderIds = orders.map((o) => o.id);
    const userIds = Array.from(
      new Set(orders.map((o) => o.userId).filter((id): id is number => id != null))
    );

    const [itemsRes, paymentsRes, usersRes] = await Promise.all([
      this.conn(tx).query(ORDER_ITEMS_SELECT, [orderIds]),
      this.conn(tx).query("SELECT * FROM payment WHERE order_id = ANY($1::bigint[])", [orderIds]),
      userIds.length > 0
        ? this.conn(tx).query("SELECT * FROM users WHERE id = ANY($1::bigint[])", [userIds])
        : Promise.resolve({ rows: [] }),
    ]);

    const itemsByOrder = new Map<number, ReturnType<typeof mapOrderItemWithProductRow>[]>();
    for (const row of itemsRes.rows) {
      const item = mapOrderItemWithProductRow(row);
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }

    const paymentByOrder = new Map<number, ReturnType<typeof mapPaymentRow>>();
    for (const row of paymentsRes.rows) {
      const payment = mapPaymentRow(row);
      if (payment.orderId != null) {
        paymentByOrder.set(payment.orderId, payment);
      }
    }

    const userById = new Map<number, ReturnType<typeof mapUserRow>>();
    for (const row of usersRes.rows) {
      const user = mapUserRow(row);
      userById.set(user.id, user);
    }

    return orders.map((order) => ({
      ...order,
      orderItems: itemsByOrder.get(order.id) ?? [],
      payment: paymentByOrder.get(order.id) ?? null,
      user: order.userId != null ? userById.get(order.userId) ?? null : null,
    }));
  }

  public async findById(id: number, tx?: DbClient): Promise<OrderEntity | null> {
    const res = await this.conn(tx).query("SELECT * FROM orders WHERE id = $1", [id]);
    if (!res.rows[0]) return null;
    const hydrated = await this.hydrateOrders([mapOrderRow(res.rows[0])], tx);
    return hydrated[0] ?? null;
  }

  public async findByUserIdOrderByPlacedAtDesc(userId: number, tx?: DbClient): Promise<OrderEntity[]> {
    const res = await this.conn(tx).query(
      "SELECT * FROM orders WHERE users_order = $1 ORDER BY placed_at DESC",
      [userId]
    );
    return this.hydrateOrders(res.rows.map(mapOrderRow), tx);
  }

  public async findAllPaged(
    pageable: PageableQuery,
    tx?: DbClient
  ): Promise<{ content: OrderEntity[]; totalElements: number }> {
    const offset = pageable.page * pageable.size;
    const countRes = await this.conn(tx).query("SELECT COUNT(*)::bigint AS total FROM orders");
    const totalElements = toNum(countRes.rows[0]?.total);
    const res = await this.conn(tx).query(
      "SELECT * FROM orders ORDER BY placed_at DESC LIMIT $1 OFFSET $2",
      [pageable.size, offset]
    );
    const content = await this.hydrateOrders(res.rows.map(mapOrderRow), tx);
    return { content, totalElements };
  }

  public async findRecent(limit: number, tx?: DbClient): Promise<OrderEntity[]> {
    const res = await this.conn(tx).query(
      "SELECT * FROM orders ORDER BY placed_at DESC LIMIT $1",
      [limit]
    );
    return this.hydrateOrders(res.rows.map(mapOrderRow), tx);
  }

  public async findByOrderStatus(status: OrderStatus, tx?: DbClient): Promise<OrderEntity[]> {
    const res = await this.conn(tx).query(
      "SELECT * FROM orders WHERE order_status = $1 ORDER BY placed_at DESC",
      [status]
    );
    return this.hydrateOrders(res.rows.map(mapOrderRow), tx);
  }

  public async findByPlacedAtBetween(start: Date, end: Date, tx?: DbClient): Promise<OrderEntity[]> {
    const res = await this.conn(tx).query(
      "SELECT * FROM orders WHERE placed_at BETWEEN $1 AND $2 ORDER BY placed_at DESC",
      [start, end]
    );
    return this.hydrateOrders(res.rows.map(mapOrderRow), tx);
  }

  public async countAll(tx?: DbClient): Promise<number> {
    const res = await this.conn(tx).query("SELECT COUNT(*)::bigint AS total FROM orders");
    return toNum(res.rows[0]?.total);
  }

  public async countByOrderStatus(status: OrderStatus, tx?: DbClient): Promise<number> {
    const res = await this.conn(tx).query(
      "SELECT COUNT(*)::bigint AS total FROM orders WHERE order_status = $1",
      [status]
    );
    return toNum(res.rows[0]?.total);
  }

  public async sumTotalPriceByOrderStatus(status: OrderStatus, tx?: DbClient): Promise<number> {
    const res = await this.conn(tx).query(
      "SELECT COALESCE(SUM(total_price), 0) AS total FROM orders WHERE order_status = $1",
      [status]
    );
    return toNum(res.rows[0]?.total);
  }

  public async sumTotalPriceByOrderStatusAndPlacedAtBetween(
    status: OrderStatus,
    start: Date,
    end: Date,
    tx?: DbClient
  ): Promise<number> {
    const res = await this.conn(tx).query(
      `SELECT COALESCE(SUM(total_price), 0) AS total
       FROM orders
       WHERE order_status = $1 AND placed_at >= $2 AND placed_at < $3`,
      [status, start, end]
    );
    return toNum(res.rows[0]?.total);
  }

  public async create(
    order: Omit<OrderEntity, "id" | "user" | "orderItems" | "payment">,
    items: Omit<OrderItemEntity, "id" | "orderId">[],
    tx?: DbClient
  ): Promise<OrderEntity> {
    const orderRes = await this.conn(tx).query(
      `INSERT INTO orders (
        total_price, number_of_items, order_status, users_order,
        shipping_door_number, shipping_street, shipping_city,
        shipping_district, shipping_state, shipping_pin_code, placed_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
      [
        order.totalPrice,
        order.numberOfItems,
        order.orderStatus,
        order.userId,
        order.shippingDoorNumber,
        order.shippingStreet,
        order.shippingCity,
        order.shippingDistrict,
        order.shippingState,
        order.shippingPinCode,
        order.placedAt,
      ]
    );
    const orderId = toNum(orderRes.rows[0].id);

    for (const item of items) {
      await this.conn(tx).query(
        `INSERT INTO order_item (product_id, order_items, quantity, size, price)
         VALUES ($1,$2,$3,$4,$5)`,
        [item.productId, orderId, item.quantity, item.size, item.price]
      );
    }

    const created = await this.findById(orderId, tx);
    return created!;
  }

  public async updateStatus(id: number, status: OrderStatus, tx?: DbClient): Promise<void> {
    await this.conn(tx).query("UPDATE orders SET order_status = $1 WHERE id = $2", [status, id]);
  }

  public async decoupleUser(userId: number, tx?: DbClient): Promise<void> {
    await this.conn(tx).query("UPDATE orders SET users_order = NULL WHERE users_order = $1", [userId]);
  }

  public async deleteById(id: number, tx?: DbClient): Promise<void> {
    await this.conn(tx).query("DELETE FROM orders WHERE id = $1", [id]);
  }
}
