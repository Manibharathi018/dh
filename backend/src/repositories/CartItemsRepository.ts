import { DbClient } from "../config/database";
import { CartItemEntity, CartItemWithProduct } from "../models";
import { ICartItemsRepository } from "./interfaces";
import { mapCartItemWithProductRow, toNullableNum, toNum } from "./rowMappers";
import { isPgUniqueViolation, resyncIdSequence, runWithOptionalSavepoint } from "./pgHelpers";

const CART_ITEM_SELECT = `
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
`;

export class PgCartItemsRepository implements ICartItemsRepository {
  constructor(private readonly db: DbClient) {}

  private conn(tx?: DbClient): DbClient {
    return tx ?? this.db;
  }

  public async findById(id: number, tx?: DbClient): Promise<CartItemWithProduct | null> {
    const res = await this.conn(tx).query(`${CART_ITEM_SELECT} WHERE ci.id = $1`, [id]);
    return res.rows[0] ? mapCartItemWithProductRow(res.rows[0]) : null;
  }

  public async findByCartId(cartId: number, tx?: DbClient): Promise<CartItemWithProduct[]> {
    const res = await this.conn(tx).query(
      `${CART_ITEM_SELECT} WHERE ci.cart_id = $1 ORDER BY ci.id ASC`,
      [cartId]
    );
    return res.rows.map(mapCartItemWithProductRow);
  }

  public async create(data: Omit<CartItemEntity, "id">, tx?: DbClient): Promise<CartItemEntity> {
    const client = this.conn(tx);
    const insertItem = async (): Promise<CartItemEntity> => {
      const res = await client.query(
        `INSERT INTO cart_items (cart_id, product_id, quantity, size, price)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [data.cartId, data.productId, data.quantity, data.size, data.price]
      );
      const row = res.rows[0];
      return {
        id: toNum(row.id),
        cartId: toNum(row.cart_id),
        productId: toNullableNum(row.product_id)!,
        quantity: toNum(row.quantity),
        size: (row.size as string | null) ?? null,
        price: toNum(row.price),
      };
    };

    return runWithOptionalSavepoint(
      client,
      Boolean(tx),
      "sp_cart_item_create",
      insertItem,
      async (err) => {
        if (!isPgUniqueViolation(err)) {
          throw err;
        }
        await resyncIdSequence(client, "cart_items");
        return insertItem();
      }
    );
  }

  public async update(
    id: number,
    quantity: number,
    price: number,
    cartId?: number,
    tx?: DbClient
  ): Promise<void> {
    if (cartId !== undefined) {
      await this.conn(tx).query(
        "UPDATE cart_items SET quantity = $1, price = $2, cart_id = $3 WHERE id = $4",
        [quantity, price, cartId, id]
      );
    } else {
      await this.conn(tx).query(
        "UPDATE cart_items SET quantity = $1, price = $2 WHERE id = $3",
        [quantity, price, id]
      );
    }
  }

  public async deleteById(id: number, tx?: DbClient): Promise<void> {
    await this.conn(tx).query("DELETE FROM cart_items WHERE id = $1", [id]);
  }

  public async deleteByCartId(cartId: number, tx?: DbClient): Promise<void> {
    await this.conn(tx).query("DELETE FROM cart_items WHERE cart_id = $1", [cartId]);
  }
}
