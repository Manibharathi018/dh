import { DbClient } from "../config/database";
import { CartEntity, CartItemWithProduct } from "../models";
import { ICartRepository } from "./interfaces";
import { mapCartItemWithProductRow, mapCartRow, toNum } from "./rowMappers";
import { isPgUniqueViolation, resyncIdSequence, runWithOptionalSavepoint } from "./pgHelpers";

const CART_ITEMS_WITH_PRODUCT_SELECT = `
  SELECT
    ci.id AS ci_id, ci.cart_id AS ci_cart_id, ci.product_id AS ci_product_id,
    ci.quantity AS ci_quantity, ci.size AS ci_size, ci.price AS ci_price,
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
  FROM cart_items ci
  JOIN product p ON ci.product_id = p.id
  LEFT JOIN category c ON p.category_id = c.id
  WHERE ci.cart_id = $1
  ORDER BY ci.id ASC
`;

export class PgCartRepository implements ICartRepository {
  constructor(private readonly db: DbClient) {}

  private conn(tx?: DbClient): DbClient {
    return tx ?? this.db;
  }

  private async hydrateCart(cart: CartEntity, tx?: DbClient): Promise<CartEntity> {
    const itemsRes = await this.conn(tx).query(CART_ITEMS_WITH_PRODUCT_SELECT, [cart.id]);
    const items: CartItemWithProduct[] = itemsRes.rows.map(mapCartItemWithProductRow);
    return { ...cart, items };
  }

  public async findById(id: number, tx?: DbClient): Promise<CartEntity | null> {
    const res = await this.conn(tx).query("SELECT * FROM cart WHERE id = $1", [id]);
    if (!res.rows[0]) return null;
    return this.hydrateCart(mapCartRow(res.rows[0]), tx);
  }

  public async findByUserId(userId: number, tx?: DbClient): Promise<CartEntity | null> {
    const res = await this.conn(tx).query("SELECT * FROM cart WHERE user_id = $1 LIMIT 1", [userId]);
    if (!res.rows[0]) return null;
    return this.hydrateCart(mapCartRow(res.rows[0]), tx);
  }

  public async findByGuestId(guestId: string, tx?: DbClient): Promise<CartEntity | null> {
    const res = await this.conn(tx).query("SELECT * FROM cart WHERE guest_id = $1 LIMIT 1", [guestId]);
    if (!res.rows[0]) return null;
    return this.hydrateCart(mapCartRow(res.rows[0]), tx);
  }

  public async create(
    data: { userId: number | null; guestId: string | null; numberOfProducts: number; totalAmount: number },
    tx?: DbClient
  ): Promise<CartEntity> {
    const client = this.conn(tx);
    const insertCart = async (): Promise<CartEntity> => {
      const res = await client.query(
        `INSERT INTO cart (user_id, guest_id, number_of_products, total_amount)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [data.userId, data.guestId, data.numberOfProducts, data.totalAmount]
      );
      return { ...mapCartRow(res.rows[0]), items: [] };
    };

    return runWithOptionalSavepoint(
      client,
      Boolean(tx),
      "sp_cart_create",
      insertCart,
      async (err) => {
        if (!isPgUniqueViolation(err)) {
          throw err;
        }
        // Handle concurrent cart creation for the same user/guest
        if (err.constraint !== "cart_pkey") {
          if (data.userId != null) {
            const existing = await this.findByUserId(data.userId, tx);
            if (existing) return existing;
          }
          if (data.guestId != null) {
            const existing = await this.findByGuestId(data.guestId, tx);
            if (existing) return existing;
          }
        }
        // Recover if cart_id_seq is behind MAX(id) after a data migration
        await resyncIdSequence(client, "cart");
        return insertCart();
      }
    );
  }

  public async updateTotals(
    cartId: number,
    numberOfProducts: number,
    totalAmount: number,
    tx?: DbClient
  ): Promise<void> {
    await this.conn(tx).query(
      "UPDATE cart SET number_of_products = $1, total_amount = $2 WHERE id = $3",
      [numberOfProducts, totalAmount, cartId]
    );
  }

  public async assignToUser(cartId: number, userId: number, tx?: DbClient): Promise<void> {
    await this.conn(tx).query(
      "UPDATE cart SET user_id = $1, guest_id = NULL WHERE id = $2",
      [toNum(userId), cartId]
    );
  }

  public async deleteById(id: number, tx?: DbClient): Promise<void> {
    await this.conn(tx).query("DELETE FROM cart WHERE id = $1", [id]);
  }
}
