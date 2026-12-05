import crypto from "crypto";
import request from "supertest";
import { Express } from "express";
import { createApp } from "../../src/app";
import { RazorpayGateway } from "../../src/config/razorpay";
import { ICloudinaryService } from "../../src/services/CloudinaryService";
import { IMailService } from "../../src/services/MailService";
import { InMemoryDatabase } from "./inMemoryDb";

export const TEST_RAZORPAY_SECRET = "test_razorpay_secret_key";
export const TEST_JWT_SECRET = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY="; // 32 bytes base64

export class MockMailService implements IMailService {
  public sentEmails: Array<{ to: string; otp: string; type: "verify" | "reset" }> = [];

  async sendEmailVerificationOtp(email: string, otp: string) {
    this.sentEmails.push({ to: email, otp, type: "verify" });
  }

  async sendForgotPasswordOtp(email: string, otp: string) {
    this.sentEmails.push({ to: email, otp, type: "reset" });
  }
}

export class MockCloudinaryService implements ICloudinaryService {
  public deletedUrls: string[] = [];

  isConfigured() {
    return true;
  }

  generateSignedUploadParams(folder = "dhanya") {
    return {
      signature: "mocked_cloudinary_signature",
      timestamp: 1700000000,
      cloudName: "mock_cloud",
      apiKey: "mock_api_key",
      folder,
    };
  }

  async uploadBuffer(_buffer: Buffer, folder = "dhanya") {
    return `https://res.cloudinary.com/mock_cloud/image/upload/v1/${folder}/uploaded.jpg`;
  }

  async deleteAssetByUrl(url: string) {
    this.deletedUrls.push(url);
  }
}

export class MockRazorpayGateway implements RazorpayGateway {
  public shouldFailRefund = false;
  public nextOrderCounter = 1;

  isConfigured() {
    return true;
  }

  async createOrder(_amountInPaise: number, _receipt: string) {
    return { id: `order_rp_${this.nextOrderCounter++}` };
  }

  verifySignature(orderId: string, paymentId: string, signature: string) {
    const expected = crypto
      .createHmac("sha256", TEST_RAZORPAY_SECRET)
      .update(`${orderId}|${paymentId}`, "utf8")
      .digest("hex");
    return expected.toLowerCase() === signature.toLowerCase();
  }

  async refundPayment(_paymentId: string, _amountInPaise: number) {
    return !this.shouldFailRefund;
  }
}

export function signRazorpay(orderId: string, paymentId: string): string {
  return crypto
    .createHmac("sha256", TEST_RAZORPAY_SECRET)
    .update(`${orderId}|${paymentId}`, "utf8")
    .digest("hex");
}

export interface TestContext {
  app: Express;
  db: InMemoryDatabase;
  mail: MockMailService;
  cloudinary: MockCloudinaryService;
  razorpay: MockRazorpayGateway;
}

export function createTestContext(): TestContext {
  const db = new InMemoryDatabase();
  const mail = new MockMailService();
  const cloudinary = new MockCloudinaryService();
  const razorpay = new MockRazorpayGateway();
  const repos = db.createRepositories();

  const app = createApp({
    ...repos,
    mailService: mail,
    cloudinaryService: cloudinary,
    razorpayGateway: razorpay,
  });

  return { app, db, mail, cloudinary, razorpay };
}

export async function registerAndLogin(
  ctx: TestContext,
  opts: {
    email: string;
    name?: string;
    password?: string;
    phoneNumber?: string;
  }
): Promise<{ token: string; userId: number; role: string }> {
  const password = opts.password ?? "Password123!";
  await request(ctx.app)
    .post(`/api/auth/send-verification?email=${encodeURIComponent(opts.email)}`)
    .expect(200);

  const otpRecord = [...ctx.mail.sentEmails]
    .reverse()
    .find((m) => m.to === opts.email && m.type === "verify");

  await request(ctx.app)
    .post("/api/auth/verify-otp")
    .send({ userName: opts.email, otp: otpRecord!.otp })
    .expect(200);

  const regRes = await request(ctx.app)
    .post("/api/auth/register")
    .send({
      name: opts.name ?? "Test User",
      userName: opts.email,
      password,
      phoneNumber: opts.phoneNumber ?? "9876543210",
    })
    .expect(200);

  return {
    token: regRes.body.token,
    userId: regRes.body.id,
    role: regRes.body.role,
  };
}
