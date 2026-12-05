import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import {
  createTestContext,
  registerAndLogin,
  signRazorpay,
  TestContext,
} from "./helpers/testApp";

describe("Orders & Payments API (/orders, /payments, /admin/orders)", () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;
  let otherToken: string;
  let productId: number;
  let addressId: number;

  beforeEach(async () => {
    ctx = createTestContext();
    adminToken = (await registerAndLogin(ctx, { email: "dhanyafactoryoutlet@gmail.com" })).token;
    userToken = (await registerAndLogin(ctx, { email: "buyer@example.com" })).token;
    otherToken = (await registerAndLogin(ctx, { email: "intruder@example.com" })).token;

    await request(ctx.app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Jackets", active: true })
      .expect(200);

    const prod = await request(ctx.app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Denim Jacket",
        price: 1500,
        categoryName: "Jackets",
        hasDressSizes: true,
        sizeLQuantity: 4,
        isActive: true,
      })
      .expect(200);
    productId = prod.body.id;

    const addr = await request(ctx.app)
      .post("/api/addresses")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        doorNumber: "42",
        street: "Park Avenue",
        city: "Coimbatore",
        district: "Coimbatore",
        state: "TN",
        pinCode: "641001",
      })
      .expect(200);
    addressId = addr.body.id;

    await request(ctx.app)
      .post(`/api/cart/add?productId=${productId}&quantity=2&size=L`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);
  });

  it("places order, creates payment, verifies Razorpay signature idempotently, deducts stock, and supports cancellation refund", async () => {
    // 1. Place order (PENDING, stock NOT yet deducted)
    const orderRes = await request(ctx.app)
      .post(`/api/orders?addressId=${addressId}`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);
    const orderId = orderRes.body.id;
    expect(orderRes.body.orderStatus).toBe("PENDING");
    expect(orderRes.body.totalPrice).toBe(3000);
    expect(orderRes.body.shippingAddress.city).toBe("Coimbatore");

    // Stock still 4 before payment verification
    const beforePayProd = await request(ctx.app).get(`/api/products/${productId}`).expect(200);
    expect(beforePayProd.body.sizeLQuantity).toBe(4);

    // 2. Create payment
    const payRes = await request(ctx.app)
      .post(`/api/payments?orderId=${orderId}`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);
    expect(payRes.body.amount).toBe(300000); // paise
    expect(payRes.body.currency).toBe("INR");
    expect(payRes.body.razorpayOrderId).toBeTruthy();

    // 3. Verify payment with valid HMAC signature
    const rpOrderId = payRes.body.razorpayOrderId;
    const rpPaymentId = "pay_valid_123";
    const sig = signRazorpay(rpOrderId, rpPaymentId);

    const verifyRes = await request(ctx.app)
      .post("/api/payments/verify")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        razorpayOrderId: rpOrderId,
        razorpayPaymentId: rpPaymentId,
        razorpaySignature: sig,
      })
      .expect(200);
    expect(verifyRes.body.success).toBe(true);
    expect(verifyRes.body.payment.paymentStatus).toBe("SUCCESS");

    // Stock is now 4 - 2 = 2
    const afterPayProd = await request(ctx.app).get(`/api/products/${productId}`).expect(200);
    expect(afterPayProd.body.sizeLQuantity).toBe(2);

    // 4. Idempotent second verify does NOT deduct stock again
    const verifyRes2 = await request(ctx.app)
      .post("/api/payments/verify")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        razorpayOrderId: rpOrderId,
        razorpayPaymentId: rpPaymentId,
        razorpaySignature: sig,
      })
      .expect(200);
    expect(verifyRes2.body.success).toBe(true);
    expect(verifyRes2.body.message).toContain("idempotent");
    const afterIdempotent = await request(ctx.app).get(`/api/products/${productId}`).expect(200);
    expect(afterIdempotent.body.sizeLQuantity).toBe(2);

    // 5. Intruder cannot view order or payment
    await request(ctx.app)
      .get(`/api/orders/${orderId}`)
      .set("Authorization", `Bearer ${otherToken}`)
      .expect(500);
    await request(ctx.app)
      .get(`/api/payments/order/${orderId}`)
      .set("Authorization", `Bearer ${otherToken}`)
      .expect(500);

    // 6. Owner fetches my orders & my payments
    const myOrders = await request(ctx.app)
      .get("/api/orders/my")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);
    expect(myOrders.body).toHaveLength(1);
    expect(myOrders.body[0].orderStatus).toBe("ORDERED");

    const myPayments = await request(ctx.app)
      .get("/api/payments/my")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);
    expect(myPayments.body).toHaveLength(1);

    // 7. Cancel paid order -> refunds via Razorpay and restores stock back to 4
    const cancelRes = await request(ctx.app)
      .put(`/api/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);
    expect(cancelRes.body.orderStatus).toBe("CANCELLED");

    const restoredProd = await request(ctx.app).get(`/api/products/${productId}`).expect(200);
    expect(restoredProd.body.sizeLQuantity).toBe(4);
  });

  it("handles invalid signature by marking payment & order FAILED, and supports admin refund & soft delete protection", async () => {
    const orderRes = await request(ctx.app)
      .post(`/api/orders?addressId=${addressId}`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    const payRes = await request(ctx.app)
      .post(`/api/payments?orderId=${orderRes.body.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    // Invalid signature -> 200 with success: false
    const badVerify = await request(ctx.app)
      .post("/api/payments/verify")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        razorpayOrderId: payRes.body.razorpayOrderId,
        razorpayPaymentId: "pay_bad",
        razorpaySignature: "bad_signature",
      })
      .expect(200);
    expect(badVerify.body.success).toBe(false);
    expect(badVerify.body.payment.paymentStatus).toBe("FAILED");

    const failedOrder = await request(ctx.app)
      .get(`/api/orders/${orderRes.body.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);
    expect(failedOrder.body.orderStatus).toBe("FAILED");

    // Now place a second order, pay & verify, then test admin refund
    const order2 = await request(ctx.app)
      .post(`/api/orders?addressId=${addressId}`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);
    const pay2 = await request(ctx.app)
      .post(`/api/payments?orderId=${order2.body.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);
    await request(ctx.app)
      .post("/api/payments/verify")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        razorpayOrderId: pay2.body.razorpayOrderId,
        razorpayPaymentId: "pay_ok_2",
        razorpaySignature: signRazorpay(pay2.body.razorpayOrderId, "pay_ok_2"),
      })
      .expect(200);

    // Non-admin cannot refund -> 403
    await request(ctx.app)
      .post(`/api/admin/orders/${order2.body.id}/refund`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(403);

    // Cannot delete active ORDERED order -> 500
    await request(ctx.app)
      .delete(`/api/orders/${order2.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(500);

    // Admin refunds order2 -> restores stock from 2 back to 4
    const refundRes = await request(ctx.app)
      .post(`/api/admin/orders/${order2.body.id}/refund`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    expect(refundRes.body.orderStatus).toBe("CANCELLED");

    const prodAfterRefund = await request(ctx.app).get(`/api/products/${productId}`).expect(200);
    expect(prodAfterRefund.body.sizeLQuantity).toBe(4);

    // Deleting a product referenced by historical order triggers soft-delete (deactivate) instead of 500
    await request(ctx.app)
      .delete(`/api/products/${productId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    const softDeleted = await request(ctx.app).get(`/api/products/${productId}`).expect(200);
    expect(softDeleted.body.isActive).toBe(false);
    expect(softDeleted.body.quantity).toBe(0);
  });
});
