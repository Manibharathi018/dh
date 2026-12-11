import { DbClient } from "../config/database";
import { PaymentStatus } from "../enums";
import { PaymentEntity } from "../models";
import { IPaymentRepository } from "./interfaces";
import { mapPaymentRow } from "./rowMappers";
import { isPgUniqueViolation, resyncIdSequence, runWithOptionalSavepoint } from "./pgHelpers";

export class PgPaymentRepository implements IPaymentRepository {
  constructor(private readonly db: DbClient) {}

  private conn(tx?: DbClient): DbClient {
    return tx ?? this.db;
  }

  public async findById(id: number, tx?: DbClient): Promise<PaymentEntity | null> {
    const res = await this.conn(tx).query("SELECT * FROM payment WHERE id = $1", [id]);
    return res.rows[0] ? mapPaymentRow(res.rows[0]) : null;
  }

  public async findByOrderId(orderId: number, tx?: DbClient): Promise<PaymentEntity | null> {
    const res = await this.conn(tx).query("SELECT * FROM payment WHERE order_id = $1", [orderId]);
    return res.rows[0] ? mapPaymentRow(res.rows[0]) : null;
  }

  public async findByRazorPayOrderId(
    razorPayOrderId: string,
    tx?: DbClient
  ): Promise<PaymentEntity | null> {
    const res = await this.conn(tx).query(
      "SELECT * FROM payment WHERE razor_pay_order_id = $1 LIMIT 1",
      [razorPayOrderId]
    );
    return res.rows[0] ? mapPaymentRow(res.rows[0]) : null;
  }

  public async findByUserId(userId: number, tx?: DbClient): Promise<PaymentEntity[]> {
    const res = await this.conn(tx).query(
      `SELECT p.* FROM payment p
       JOIN orders o ON p.order_id = o.id
       WHERE o.users_order = $1
       ORDER BY p.id DESC`,
      [userId]
    );
    return res.rows.map(mapPaymentRow);
  }

  public async create(data: Omit<PaymentEntity, "id">, tx?: DbClient): Promise<PaymentEntity> {
    const client = this.conn(tx);
    const insertPayment = async (): Promise<PaymentEntity> => {
      const res = await client.query(
        `INSERT INTO payment (
          order_id, payment_method, payment_status, price,
          razor_pay_order_id, razor_pay_payment_id, razor_pay_signature, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [
          data.orderId,
          data.paymentMethod,
          data.paymentStatus,
          data.price,
          data.razorPayOrderId,
          data.razorPayPaymentId,
          data.razorPaySignature,
          data.createdAt,
        ]
      );
      return mapPaymentRow(res.rows[0]);
    };

    return runWithOptionalSavepoint(
      client,
      Boolean(tx),
      "sp_payment_create",
      insertPayment,
      async (err) => {
        if (!isPgUniqueViolation(err) || err.constraint !== "payment_pkey") {
          throw err;
        }
        await resyncIdSequence(client, "payment");
        return insertPayment();
      }
    );
  }

  public async updateVerification(
    id: number,
    status: PaymentStatus,
    razorPayPaymentId: string | null,
    razorPaySignature: string | null,
    tx?: DbClient
  ): Promise<PaymentEntity> {
    const res = await this.conn(tx).query(
      `UPDATE payment SET
        payment_status = $1,
        razor_pay_payment_id = COALESCE($2, razor_pay_payment_id),
        razor_pay_signature = COALESCE($3, razor_pay_signature)
      WHERE id = $4 RETURNING *`,
      [status, razorPayPaymentId, razorPaySignature, id]
    );
    return mapPaymentRow(res.rows[0]);
  }
}
