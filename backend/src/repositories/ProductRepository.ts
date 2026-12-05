import { DbClient } from "../config/database";
import { ProductFilterDTO } from "../dto";
import { ProductEntity } from "../models";
import { IProductRepository, PageableQuery } from "./interfaces";
import { mapProductRow, toNum } from "./rowMappers";

const PRODUCT_SELECT = `
  SELECT p.*, c.name AS category_name
  FROM product p
  LEFT JOIN category c ON p.category_id = c.id
`;

const SORT_COLUMN_MAP: Record<string, string> = {
  id: "p.id",
  name: "p.name",
  price: "p.price",
  discountPercentage: "p.discount_percentage",
  quantity: "p.quantity",
  createdAt: "p.created_at",
};

const DRESS_SIZE_COLUMNS: Record<string, string> = {
  S: "size_s_quantity",
  M: "size_m_quantity",
  L: "size_l_quantity",
  XL: "size_xl_quantity",
  XXL: "size_xxl_quantity",
  "3XL": "size_3xl_quantity",
  "4XL": "size_4xl_quantity",
};

const SHOE_SIZE_COLUMNS: Record<string, string> = {
  "7": "size_7_quantity",
  "8": "size_8_quantity",
  "9": "size_9_quantity",
  "10": "size_10_quantity",
  "11": "size_11_quantity",
  "12": "size_12_quantity",
  "13": "size_13_quantity",
};

function buildOrderBy(sort?: string, defaultOrder = "p.id ASC"): string {
  if (!sort) return defaultOrder;
  const [field, dirRaw] = sort.split(",");
  const col = SORT_COLUMN_MAP[field?.trim() || ""];
  if (!col) return defaultOrder;
  const dir = dirRaw?.trim().toUpperCase() === "DESC" ? "DESC" : "ASC";
  return `${col} ${dir}`;
}

export class PgProductRepository implements IProductRepository {
  constructor(private readonly db: DbClient) {}

  private conn(tx?: DbClient): DbClient {
    return tx ?? this.db;
  }

  public async findAllPaged(
    pageable: PageableQuery,
    tx?: DbClient
  ): Promise<{ content: ProductEntity[]; totalElements: number }> {
    const offset = pageable.page * pageable.size;
    const orderBy = buildOrderBy(pageable.sort);
    const countRes = await this.conn(tx).query("SELECT COUNT(*)::bigint AS total FROM product");
    const totalElements = toNum(countRes.rows[0]?.total);
    const res = await this.conn(tx).query(
      `${PRODUCT_SELECT} ORDER BY ${orderBy} LIMIT $1 OFFSET $2`,
      [pageable.size, offset]
    );
    return { content: res.rows.map((r) => mapProductRow(r)), totalElements };
  }

  public async findById(id: number, tx?: DbClient): Promise<ProductEntity | null> {
    const res = await this.conn(tx).query(`${PRODUCT_SELECT} WHERE p.id = $1`, [id]);
    return res.rows[0] ? mapProductRow(res.rows[0]) : null;
  }

  public async searchActive(
    query: string,
    pageable: PageableQuery,
    tx?: DbClient
  ): Promise<{ content: ProductEntity[]; totalElements: number }> {
    const pattern = `%${query}%`;
    const offset = pageable.page * pageable.size;
    const orderBy = buildOrderBy(pageable.sort);

    const where = `
      WHERE (LOWER(p.name) LIKE LOWER($1)
         OR LOWER(COALESCE(c.name, '')) LIKE LOWER($1)
         OR LOWER(COALESCE(p.description, '')) LIKE LOWER($1))
        AND p.is_active = TRUE
    `;

    const countRes = await this.conn(tx).query(
      `SELECT COUNT(*)::bigint AS total FROM product p LEFT JOIN category c ON p.category_id = c.id ${where}`,
      [pattern]
    );
    const totalElements = toNum(countRes.rows[0]?.total);

    const res = await this.conn(tx).query(
      `${PRODUCT_SELECT} ${where} ORDER BY ${orderBy} LIMIT $2 OFFSET $3`,
      [pattern, pageable.size, offset]
    );
    return { content: res.rows.map((r) => mapProductRow(r)), totalElements };
  }

  public async findByCategoryIdsAndActive(
    categoryIds: number[],
    active: boolean,
    pageable: PageableQuery,
    tx?: DbClient
  ): Promise<{ content: ProductEntity[]; totalElements: number }> {
    if (categoryIds.length === 0) {
      return { content: [], totalElements: 0 };
    }
    const offset = pageable.page * pageable.size;
    const orderBy = buildOrderBy(pageable.sort);
    const countRes = await this.conn(tx).query(
      "SELECT COUNT(*)::bigint AS total FROM product WHERE category_id = ANY($1::bigint[]) AND is_active = $2",
      [categoryIds, active]
    );
    const totalElements = toNum(countRes.rows[0]?.total);
    const res = await this.conn(tx).query(
      `${PRODUCT_SELECT} WHERE p.category_id = ANY($1::bigint[]) AND p.is_active = $2 ORDER BY ${orderBy} LIMIT $3 OFFSET $4`,
      [categoryIds, active, pageable.size, offset]
    );
    return { content: res.rows.map((r) => mapProductRow(r)), totalElements };
  }

  public async findFeaturedActive(tx?: DbClient): Promise<ProductEntity[]> {
    const res = await this.conn(tx).query(
      `${PRODUCT_SELECT} WHERE p.featured = TRUE AND p.is_active = TRUE ORDER BY p.id ASC`
    );
    return res.rows.map((r) => mapProductRow(r));
  }

  public async findActiveRecent(
    pageable: PageableQuery,
    tx?: DbClient
  ): Promise<{ content: ProductEntity[]; totalElements: number }> {
    const offset = pageable.page * pageable.size;
    const countRes = await this.conn(tx).query(
      "SELECT COUNT(*)::bigint AS total FROM product WHERE is_active = TRUE"
    );
    const totalElements = toNum(countRes.rows[0]?.total);
    const res = await this.conn(tx).query(
      `${PRODUCT_SELECT} WHERE p.is_active = TRUE ORDER BY p.created_at DESC LIMIT $1 OFFSET $2`,
      [pageable.size, offset]
    );
    return { content: res.rows.map((r) => mapProductRow(r)), totalElements };
  }

  public async filterProducts(
    filter: ProductFilterDTO,
    pageable: PageableQuery,
    tx?: DbClient
  ): Promise<{ content: ProductEntity[]; totalElements: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filter.category != null && filter.category !== "") {
      params.push(filter.category);
      conditions.push(`LOWER(c.name) = LOWER($${params.length})`);
    }
    if (filter.minPrice != null) {
      params.push(filter.minPrice);
      conditions.push(`p.price >= $${params.length}`);
    }
    if (filter.maxPrice != null) {
      params.push(filter.maxPrice);
      conditions.push(`p.price <= $${params.length}`);
    }
    if (filter.active != null) {
      params.push(filter.active);
      conditions.push(`p.is_active = $${params.length}`);
    }
    if (filter.brand != null && filter.brand !== "") {
      params.push(filter.brand);
      conditions.push(`LOWER(COALESCE(p.brand, '')) = LOWER($${params.length})`);
    }
    if (filter.featured != null) {
      params.push(filter.featured);
      conditions.push(`p.featured = $${params.length}`);
    }
    if (filter.inStock === true) {
      conditions.push(
        `(p.quantity > 0 OR p.size_s_quantity > 0 OR p.size_m_quantity > 0 OR p.size_l_quantity > 0 OR p.size_xl_quantity > 0 OR p.size_xxl_quantity > 0 OR p.size_3xl_quantity > 0 OR p.size_4xl_quantity > 0 OR p.size_7_quantity > 0 OR p.size_8_quantity > 0 OR p.size_9_quantity > 0 OR p.size_10_quantity > 0 OR p.size_11_quantity > 0 OR p.size_12_quantity > 0 OR p.size_13_quantity > 0)`
      );
    }
    if (filter.keyword != null && filter.keyword.trim() !== "") {
      params.push(`%${filter.keyword.trim()}%`);
      conditions.push(
        `(LOWER(p.name) LIKE LOWER($${params.length}) OR LOWER(COALESCE(p.description, '')) LIKE LOWER($${params.length}) OR LOWER(COALESCE(c.name, '')) LIKE LOWER($${params.length}))`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const orderBy = buildOrderBy(pageable.sort);

    const countRes = await this.conn(tx).query(
      `SELECT COUNT(*)::bigint AS total FROM product p LEFT JOIN category c ON p.category_id = c.id ${whereClause}`,
      params
    );
    const totalElements = toNum(countRes.rows[0]?.total);

    const offset = pageable.page * pageable.size;
    const pagedParams = [...params, pageable.size, offset];
    const res = await this.conn(tx).query(
      `${PRODUCT_SELECT} ${whereClause} ORDER BY ${orderBy} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      pagedParams
    );
    return { content: res.rows.map((r) => mapProductRow(r)), totalElements };
  }

  public async create(
    data: Omit<ProductEntity, "id" | "categoryName" | "createdAt">,
    tx?: DbClient
  ): Promise<ProductEntity> {
    const res = await this.conn(tx).query(
      `INSERT INTO product (
        name, price, discount_percentage, images, description, quantity, is_active,
        category_id, featured, has_dress_sizes, has_shoe_sizes,
        size_s_quantity, size_m_quantity, size_l_quantity, size_xl_quantity,
        size_xxl_quantity, size_3xl_quantity, size_4xl_quantity,
        size_7_quantity, size_8_quantity, size_9_quantity, size_10_quantity,
        size_11_quantity, size_12_quantity, size_13_quantity, brand
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,
        $12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26
      ) RETURNING id`,
      [
        data.name,
        data.price,
        data.discountPercentage,
        data.images,
        data.description,
        data.quantity,
        data.isActive,
        data.categoryId,
        data.featured,
        data.hasDressSizes,
        data.hasShoeSizes,
        data.sizeSQuantity,
        data.sizeMQuantity,
        data.sizeLQuantity,
        data.sizeXLQuantity,
        data.sizeXXLQuantity,
        data.size3XLQuantity,
        data.size4XLQuantity,
        data.size7Quantity,
        data.size8Quantity,
        data.size9Quantity,
        data.size10Quantity,
        data.size11Quantity,
        data.size12Quantity,
        data.size13Quantity,
        data.brand,
      ]
    );
    const created = await this.findById(toNum(res.rows[0].id), tx);
    return created!;
  }

  public async update(
    product: Omit<ProductEntity, "categoryName">,
    tx?: DbClient
  ): Promise<ProductEntity> {
    await this.conn(tx).query(
      `UPDATE product SET
        name=$1, price=$2, discount_percentage=$3, images=$4, description=$5,
        quantity=$6, is_active=$7, category_id=$8, featured=$9,
        has_dress_sizes=$10, has_shoe_sizes=$11,
        size_s_quantity=$12, size_m_quantity=$13, size_l_quantity=$14,
        size_xl_quantity=$15, size_xxl_quantity=$16, size_3xl_quantity=$17,
        size_4xl_quantity=$18, size_7_quantity=$19, size_8_quantity=$20,
        size_9_quantity=$21, size_10_quantity=$22, size_11_quantity=$23,
        size_12_quantity=$24, size_13_quantity=$25, brand=$26
      WHERE id=$27`,
      [
        product.name,
        product.price,
        product.discountPercentage,
        product.images,
        product.description,
        product.quantity,
        product.isActive,
        product.categoryId,
        product.featured,
        product.hasDressSizes,
        product.hasShoeSizes,
        product.sizeSQuantity,
        product.sizeMQuantity,
        product.sizeLQuantity,
        product.sizeXLQuantity,
        product.sizeXXLQuantity,
        product.size3XLQuantity,
        product.size4XLQuantity,
        product.size7Quantity,
        product.size8Quantity,
        product.size9Quantity,
        product.size10Quantity,
        product.size11Quantity,
        product.size12Quantity,
        product.size13Quantity,
        product.brand,
        product.id,
      ]
    );
    const updated = await this.findById(product.id, tx);
    return updated!;
  }

  public async deleteById(id: number, tx?: DbClient): Promise<void> {
    await this.conn(tx).query("DELETE FROM product WHERE id = $1", [id]);
  }

  public async countAll(tx?: DbClient): Promise<number> {
    const res = await this.conn(tx).query("SELECT COUNT(*)::bigint AS total FROM product");
    return toNum(res.rows[0]?.total);
  }

  public async countByQuantityLessThanEqual(qty: number, tx?: DbClient): Promise<number> {
    const res = await this.conn(tx).query(
      "SELECT COUNT(*)::bigint AS total FROM product WHERE quantity <= $1",
      [qty]
    );
    return toNum(res.rows[0]?.total);
  }

  public async findByQuantityLessThanEqual(qty: number, tx?: DbClient): Promise<ProductEntity[]> {
    const res = await this.conn(tx).query(
      `${PRODUCT_SELECT} WHERE p.quantity <= $1 ORDER BY p.id ASC`,
      [qty]
    );
    return res.rows.map((r) => mapProductRow(r));
  }

  public async countByIsActive(isActive: boolean, tx?: DbClient): Promise<number> {
    const res = await this.conn(tx).query(
      "SELECT COUNT(*)::bigint AS total FROM product WHERE is_active = $1",
      [isActive]
    );
    return toNum(res.rows[0]?.total);
  }

  public async countByFeaturedTrue(tx?: DbClient): Promise<number> {
    const res = await this.conn(tx).query(
      "SELECT COUNT(*)::bigint AS total FROM product WHERE featured = TRUE"
    );
    return toNum(res.rows[0]?.total);
  }

  public async countByCategoryId(categoryId: number, tx?: DbClient): Promise<number> {
    const res = await this.conn(tx).query(
      "SELECT COUNT(*)::bigint AS total FROM product WHERE category_id = $1",
      [categoryId]
    );
    return toNum(res.rows[0]?.total);
  }

  private resolveStockColumn(product: ProductEntity, size: string | null): string | null {
    if (product.hasDressSizes) {
      const key = size ? size.toUpperCase().trim() : "";
      return DRESS_SIZE_COLUMNS[key] ?? null;
    }
    if (product.hasShoeSizes) {
      const key = size ? size.toUpperCase().trim() : "";
      return SHOE_SIZE_COLUMNS[key] ?? null;
    }
    return "quantity";
  }

  public async decreaseStock(
    productId: number,
    qty: number,
    size: string | null,
    tx?: DbClient
  ): Promise<number> {
    const product = await this.findById(productId, tx);
    if (!product) return 0;
    const col = this.resolveStockColumn(product, size);
    if (!col) return 0;
    const res = await this.conn(tx).query(
      `UPDATE product SET ${col} = ${col} - $1 WHERE id = $2 AND ${col} >= $1`,
      [qty, productId]
    );
    return res.rowCount ?? 0;
  }

  public async increaseStock(
    productId: number,
    qty: number,
    size: string | null,
    tx?: DbClient
  ): Promise<number> {
    const product = await this.findById(productId, tx);
    if (!product) return 0;
    const col = this.resolveStockColumn(product, size);
    if (!col) return 0;
    const res = await this.conn(tx).query(
      `UPDATE product SET ${col} = ${col} + $1 WHERE id = $2`,
      [qty, productId]
    );
    return res.rowCount ?? 0;
  }
}
