import { DbClient } from "../config/database";
import { AddressEntity } from "../models";
import { IAddressRepository } from "./interfaces";
import { mapAddressRow } from "./rowMappers";

export class PgAddressRepository implements IAddressRepository {
  constructor(private readonly db: DbClient) {}

  private conn(tx?: DbClient): DbClient {
    return tx ?? this.db;
  }

  public async findById(id: number, tx?: DbClient): Promise<AddressEntity | null> {
    const res = await this.conn(tx).query("SELECT * FROM address WHERE id = $1", [id]);
    return res.rows[0] ? mapAddressRow(res.rows[0]) : null;
  }

  public async findByUserId(userId: number, tx?: DbClient): Promise<AddressEntity[]> {
    const res = await this.conn(tx).query(
      "SELECT * FROM address WHERE users_address = $1 ORDER BY id ASC",
      [userId]
    );
    return res.rows.map(mapAddressRow);
  }

  public async findDefaultByUserId(userId: number, tx?: DbClient): Promise<AddressEntity | null> {
    const res = await this.conn(tx).query(
      "SELECT * FROM address WHERE users_address = $1 AND default_address = TRUE LIMIT 1",
      [userId]
    );
    return res.rows[0] ? mapAddressRow(res.rows[0]) : null;
  }

  public async create(data: Omit<AddressEntity, "id">, tx?: DbClient): Promise<AddressEntity> {
    const res = await this.conn(tx).query(
      `INSERT INTO address (
        door_number, street, city, district, state, pin_code, users_address, default_address
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        data.doorNumber,
        data.street,
        data.city,
        data.district,
        data.state,
        data.pinCode,
        data.userId,
        Boolean(data.defaultAddress),
      ]
    );
    return mapAddressRow(res.rows[0]);
  }

  public async update(address: AddressEntity, tx?: DbClient): Promise<AddressEntity> {
    const res = await this.conn(tx).query(
      `UPDATE address SET
        door_number = $1, street = $2, city = $3, district = $4, state = $5,
        pin_code = $6, default_address = $7
      WHERE id = $8 RETURNING *`,
      [
        address.doorNumber,
        address.street,
        address.city,
        address.district,
        address.state,
        address.pinCode,
        Boolean(address.defaultAddress),
        address.id,
      ]
    );
    return mapAddressRow(res.rows[0]);
  }

  public async deleteById(id: number, tx?: DbClient): Promise<void> {
    await this.conn(tx).query("DELETE FROM address WHERE id = $1", [id]);
  }

  public async deleteByUserId(userId: number, tx?: DbClient): Promise<void> {
    await this.conn(tx).query("DELETE FROM address WHERE users_address = $1", [userId]);
  }
}
