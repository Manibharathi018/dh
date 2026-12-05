import { DbClient } from "../config/database";
import { Role } from "../enums";
import { UserEntity } from "../models";
import { IUserRepository } from "./interfaces";
import { mapUserRow } from "./rowMappers";

export class PgUserRepository implements IUserRepository {
  constructor(private readonly db: DbClient) {}

  private conn(tx?: DbClient): DbClient {
    return tx ?? this.db;
  }

  public async findAll(tx?: DbClient): Promise<UserEntity[]> {
    const res = await this.conn(tx).query("SELECT * FROM users ORDER BY id ASC");
    return res.rows.map(mapUserRow);
  }

  public async findById(id: number, tx?: DbClient): Promise<UserEntity | null> {
    const res = await this.conn(tx).query("SELECT * FROM users WHERE id = $1", [id]);
    return res.rows[0] ? mapUserRow(res.rows[0]) : null;
  }

  public async findByUserName(userName: string, tx?: DbClient): Promise<UserEntity | null> {
    const res = await this.conn(tx).query("SELECT * FROM users WHERE user_name = $1", [userName]);
    return res.rows[0] ? mapUserRow(res.rows[0]) : null;
  }

  public async findByUserNameOrPhoneNumber(input: string, tx?: DbClient): Promise<UserEntity | null> {
    const res = await this.conn(tx).query(
      "SELECT * FROM users WHERE user_name = $1 OR phone_number = $1 LIMIT 1",
      [input]
    );
    return res.rows[0] ? mapUserRow(res.rows[0]) : null;
  }

  public async findByPasswordResetOtp(otp: string, tx?: DbClient): Promise<UserEntity | null> {
    const res = await this.conn(tx).query(
      "SELECT * FROM users WHERE password_reset_otp = $1 LIMIT 1",
      [otp]
    );
    return res.rows[0] ? mapUserRow(res.rows[0]) : null;
  }

  public async create(data: Omit<UserEntity, "id">, tx?: DbClient): Promise<UserEntity> {
    const res = await this.conn(tx).query(
      `INSERT INTO users (
        name, user_name, password, role, is_verified, registration_completed,
        phone_number, email_verification_otp, email_verification_otp_expiry,
        password_reset_otp, password_reset_otp_expiry
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        data.name,
        data.userName,
        data.password,
        data.role || Role.USER,
        data.isVerified,
        data.registrationCompleted,
        data.phoneNumber,
        data.emailVerificationOtp,
        data.emailVerificationOtpExpiry,
        data.passwordResetOtp,
        data.passwordResetOtpExpiry,
      ]
    );
    return mapUserRow(res.rows[0]);
  }

  public async update(user: UserEntity, tx?: DbClient): Promise<UserEntity> {
    const res = await this.conn(tx).query(
      `UPDATE users SET
        name = $1, user_name = $2, password = $3, role = $4, is_verified = $5,
        registration_completed = $6, phone_number = $7,
        email_verification_otp = $8, email_verification_otp_expiry = $9,
        password_reset_otp = $10, password_reset_otp_expiry = $11
      WHERE id = $12 RETURNING *`,
      [
        user.name,
        user.userName,
        user.password,
        user.role,
        user.isVerified,
        user.registrationCompleted,
        user.phoneNumber,
        user.emailVerificationOtp,
        user.emailVerificationOtpExpiry,
        user.passwordResetOtp,
        user.passwordResetOtpExpiry,
        user.id,
      ]
    );
    return mapUserRow(res.rows[0]);
  }

  public async updateRole(userId: number, role: Role, tx?: DbClient): Promise<UserEntity | null> {
    const res = await this.conn(tx).query(
      "UPDATE users SET role = $1 WHERE id = $2 RETURNING *",
      [role, userId]
    );
    return res.rows[0] ? mapUserRow(res.rows[0]) : null;
  }

  public async deleteById(id: number, tx?: DbClient): Promise<void> {
    await this.conn(tx).query("DELETE FROM users WHERE id = $1", [id]);
  }
}
