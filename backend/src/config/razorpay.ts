import crypto from "crypto";
import Razorpay from "razorpay";
import { config } from "./env";

export interface RazorpayGateway {
  isConfigured(): boolean;
  createOrder(amountInPaise: number, receipt: string, currency?: string): Promise<{ id: string }>;
  verifySignature(orderId: string, paymentId: string, signature: string): boolean;
  refundPayment(paymentId: string, amountInPaise: number): Promise<boolean>;
}

export class RazorpayGatewayImpl implements RazorpayGateway {
  private readonly keyId: string;
  private readonly keySecret: string;

  constructor(keyId = config.razorpayKeyId, keySecret = config.razorpaySecret) {
    this.keyId = keyId;
    this.keySecret = keySecret;
  }

  public isConfigured(): boolean {
    return Boolean(this.keyId.trim() && this.keySecret.trim());
  }

  public async createOrder(
    amountInPaise: number,
    receipt: string,
    currency = "INR"
  ): Promise<{ id: string }> {
    if (!this.isConfigured()) {
      throw new Error("Razorpay payment credentials are not configured on the server.");
    }
    const client = new Razorpay({
      key_id: this.keyId.trim(),
      key_secret: this.keySecret.trim(),
    });
    try {
      const order = await client.orders.create({
        amount: amountInPaise,
        currency,
        receipt,
      });
      return { id: order.id };
    } catch (err: any) {
      const desc =
        err?.error?.description ||
        err?.description ||
        err?.message ||
        "Razorpay order creation failed";
      const errCode = err?.statusCode ? ` (HTTP ${err.statusCode})` : "";
      throw new Error(`Razorpay error${errCode}: ${desc}`);
    }
  }

  public verifySignature(orderId: string, paymentId: string, signature: string): boolean {
    if (!this.keySecret.trim() || !signature?.trim()) {
      return false;
    }
    try {
      const payload = `${orderId}|${paymentId}`;
      const expected = crypto
        .createHmac("sha256", this.keySecret)
        .update(payload, "utf8")
        .digest("hex");
      return expected.toLowerCase() === signature.toLowerCase();
    } catch {
      return false;
    }
  }

  public async refundPayment(paymentId: string, amountInPaise: number): Promise<boolean> {
    if (!this.isConfigured()) {
      return false;
    }
    try {
      const client = new Razorpay({
        key_id: this.keyId,
        key_secret: this.keySecret,
      });
      const refund = await client.payments.refund(paymentId, {
        amount: amountInPaise,
        speed: "normal",
      });
      return Boolean(refund && refund.id);
    } catch (err) {
      console.error("[REFUND ERROR] Razorpay refund failed:", err);
      return false;
    }
  }
}
