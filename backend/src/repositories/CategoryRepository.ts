import { DbClient } from "../config/database";
import { CategoryEntity } from "../models";
import { ICategoryRepository, PageableQuery } from "./interfaces";
import { mapCategoryRow, toNum } from "./rowMappers";

const CATEGORY_SELECT = `
  SELECT c.*, p.name AS parent_name
  FROM category c
  LEFT JOIN category p ON c.parent_id = p.id
`;

export class PgCategoryRepository implements ICategoryRepository {
  constructor(private readonly db: DbClient) {}

  private conn(tx?: DbClient): DbClient {
    return tx ?? this.db;
  }

  public async findAll(tx?: DbClient): Promise<CategoryEntity[]> {
    const res = await this.conn(tx).query(`${CATEGORY_SELECT} ORDER BY c.id ASC`);
    return res.rows.map(mapCategoryRow);
  }

  public async findAllPaged(
    pageable: PageableQuery,
    tx?: DbClient
  ): Promise<{ content: CategoryEntity[]; totalElements: number }> {
    const offset = pageable.page * pageable.size;
    const countRes = await this.conn(tx).query("SELECT COUNT(*)::bigint AS total FROM category");
    const totalElements = toNum(countRes.rows[0]?.total);
    const res = await this.conn(tx).query(
      `${CATEGORY_SELECT} ORDER BY c.id ASC LIMIT $1 OFFSET $2`,
      [pageable.size, offset]
    );
    return { content: res.rows.map(mapCategoryRow), totalElements };
  }

  public async findById(id: number, tx?: DbClient): Promise<CategoryEntity | null> {
    const res = await this.conn(tx).query(`${CATEGORY_SELECT} WHERE c.id = $1`, [id]);
    return res.rows[0] ? mapCategoryRow(res.rows[0]) : null;
  }

  public async findByNameIgnoreCase(name: string, tx?: DbClient): Promise<CategoryEntity | null> {
    const res = await this.conn(tx).query(
      `${CATEGORY_SELECT} WHERE LOWER(c.name) = LOWER($1) LIMIT 1`,
      [name]
    );
    return res.rows[0] ? mapCategoryRow(res.rows[0]) : null;
  }

  public async findBySlug(slug: string, tx?: DbClient): Promise<CategoryEntity | null> {
    const res = await this.conn(tx).query(
      `${CATEGORY_SELECT} WHERE c.slug = $1 LIMIT 1`,
      [slug]
    );
    return res.rows[0] ? mapCategoryRow(res.rows[0]) : null;
  }

  public async findByActive(active: boolean, tx?: DbClient): Promise<CategoryEntity[]> {
    const res = await this.conn(tx).query(
      `${CATEGORY_SELECT} WHERE c.active = $1 ORDER BY c.id ASC`,
      [active]
    );
    return res.rows.map(mapCategoryRow);
  }

  public async findByParentId(parentId: number, tx?: DbClient): Promise<CategoryEntity[]> {
    const res = await this.conn(tx).query(
      `${CATEGORY_SELECT} WHERE c.parent_id = $1 ORDER BY c.id ASC`,
      [parentId]
    );
    return res.rows.map(mapCategoryRow);
  }

  public async existsByNameIgnoreCase(name: string, tx?: DbClient): Promise<boolean> {
    const res = await this.conn(tx).query(
      "SELECT 1 FROM category WHERE LOWER(name) = LOWER($1) LIMIT 1",
      [name]
    );
    return res.rows.length > 0;
  }

  public async create(
    data: Omit<CategoryEntity, "id" | "parentName">,
    tx?: DbClient
  ): Promise<CategoryEntity> {
    const res = await this.conn(tx).query(
      `INSERT INTO category (name, slug, parent_id, description, image_url, address, active)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [
        data.name,
        data.slug,
        data.parentId,
        data.description,
        data.imageUrl,
        data.address,
        data.active ?? true,
      ]
    );
    const created = await this.findById(toNum(res.rows[0].id), tx);
    return created!;
  }

  public async update(
    category: Omit<CategoryEntity, "parentName">,
    tx?: DbClient
  ): Promise<CategoryEntity> {
    await this.conn(tx).query(
      `UPDATE category SET
        name = $1, slug = $2, parent_id = $3, description = $4,
        image_url = $5, address = $6, active = $7
       WHERE id = $8`,
      [
        category.name,
        category.slug,
        category.parentId,
        category.description,
        category.imageUrl,
        category.address,
        category.active,
        category.id,
      ]
    );
    const updated = await this.findById(category.id, tx);
    return updated!;
  }

  public async deleteById(id: number, tx?: DbClient): Promise<void> {
    await this.conn(tx).query("DELETE FROM category WHERE id = $1", [id]);
  }
}
