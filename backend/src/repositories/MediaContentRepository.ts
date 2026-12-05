import { DbClient } from "../config/database";
import { MediaContentEntity } from "../models";
import { IMediaContentRepository } from "./interfaces";
import { mapMediaRow } from "./rowMappers";

export class PgMediaContentRepository implements IMediaContentRepository {
  constructor(private readonly db: DbClient) {}

  private conn(tx?: DbClient): DbClient {
    return tx ?? this.db;
  }

  public async findById(id: number, tx?: DbClient): Promise<MediaContentEntity | null> {
    const res = await this.conn(tx).query("SELECT * FROM media_content WHERE id = $1", [id]);
    return res.rows[0] ? mapMediaRow(res.rows[0]) : null;
  }

  public async findBanners(tx?: DbClient): Promise<MediaContentEntity[]> {
    const res = await this.conn(tx).query(
      "SELECT * FROM media_content WHERE isbannerimage = TRUE ORDER BY id ASC"
    );
    return res.rows.map(mapMediaRow);
  }

  public async findReviewVideos(tx?: DbClient): Promise<MediaContentEntity[]> {
    const res = await this.conn(tx).query(
      "SELECT * FROM media_content WHERE isreviewvideo = TRUE ORDER BY id ASC"
    );
    return res.rows.map(mapMediaRow);
  }

  public async findExperienceCollection(tx?: DbClient): Promise<MediaContentEntity[]> {
    const res = await this.conn(tx).query(
      "SELECT * FROM media_content WHERE isexperiencecollection = TRUE ORDER BY id ASC"
    );
    return res.rows.map(mapMediaRow);
  }

  public async create(
    data: Omit<MediaContentEntity, "id">,
    tx?: DbClient
  ): Promise<MediaContentEntity> {
    const count =
      (data.isbannerimage ? 1 : 0) +
      (data.isreviewvideo ? 1 : 0) +
      (data.isexperiencecollection ? 1 : 0);
    if (count !== 1) {
      throw new Error("Exactly one media type must be selected");
    }

    const res = await this.conn(tx).query(
      `INSERT INTO media_content (address, isbannerimage, isreviewvideo, isexperiencecollection)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [data.address, data.isbannerimage, data.isreviewvideo, data.isexperiencecollection]
    );
    return mapMediaRow(res.rows[0]);
  }

  public async deleteById(id: number, tx?: DbClient): Promise<boolean> {
    const res = await this.conn(tx).query("DELETE FROM media_content WHERE id = $1", [id]);
    return (res.rowCount ?? 0) > 0;
  }
}
