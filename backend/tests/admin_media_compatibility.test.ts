import request from "supertest";
import { describe, expect, it } from "vitest";
import { JwtUtils } from "../src/security/jwtUtils";
import {
  createTestContext,
  registerAndLogin,
  signRazorpay,
} from "./helpers/testApp";

describe("Media, Admin Dashboard, Admin Users & Compatibility Contracts", () => {
  it("manages media content with URL validation, Cloudinary signing, and cleanup on delete", async () => {
    const ctx = createTestContext();
    const admin = await registerAndLogin(ctx, { email: "dhanyafactoryoutlet@gmail.com" });
    const user = await registerAndLogin(ctx, { email: "regular@example.com" });

    // Customer cannot add media or request signed upload
    await request(ctx.app)
      .post("/api/admin/media/banner")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ address: "https://res.cloudinary.com/demo/image/upload/b1.jpg" })
      .expect(403);

    await request(ctx.app)
      .post("/api/admin/media/sign")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ folder: "banners" })
      .expect(403);

    // Signed upload params for admin (never exposes secret)
    const signRes = await request(ctx.app)
      .post("/api/admin/media/sign")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ folder: "banners" })
      .expect(200);
    expect(signRes.body.signature).toBeTruthy();
    expect(signRes.body.apiKey).toBeTruthy();
    expect(signRes.body.apiSecret).toBeUndefined();

    // Invalid URL -> 400
    await request(ctx.app)
      .post("/api/admin/media/banner")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ address: "ftp://invalid.url/img.jpg" })
      .expect(400);

    // Add banner, review video, experience collection
    const banner = await request(ctx.app)
      .post("/api/admin/media/banner")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ address: "https://res.cloudinary.com/demo/image/upload/v1/banner1.jpg" })
      .expect(200);

    await request(ctx.app)
      .post("/api/admin/media/review-video")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ address: "https://res.cloudinary.com/demo/video/upload/v1/review1.mp4" })
      .expect(200);

    await request(ctx.app)
      .post("/api/admin/media/experience-collection")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ address: "https://res.cloudinary.com/demo/video/upload/v1/exp1.mp4" })
      .expect(200);

    const banners = await request(ctx.app).get("/api/media/banners").expect(200);
    expect(banners.body).toHaveLength(1);
    expect(banners.body[0].isbannerimage).toBe(true);

    const reviews = await request(ctx.app).get("/api/media/review-videos").expect(200);
    expect(reviews.body).toHaveLength(1);

    const exp = await request(ctx.app).get("/api/media/experience-collection").expect(200);
    expect(exp.body).toHaveLength(1);

    // Delete media -> cleans up Cloudinary asset & returns 404 on repeat
    await request(ctx.app)
      .delete(`/api/admin/media/${banner.body.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(ctx.cloudinary.deletedUrls).toContain(
      "https://res.cloudinary.com/demo/image/upload/v1/banner1.jpg"
    );

    await request(ctx.app)
      .delete(`/api/admin/media/${banner.body.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(404);
  });

  it("supports admin dashboard KPIs, date range queries, user role management, and safe user deletion", async () => {
    const ctx = createTestContext();
    const admin = await registerAndLogin(ctx, { email: "dhanyafactoryoutlet@gmail.com" });
    const customer = await registerAndLogin(ctx, { email: "vip@example.com" });

    // Create category, product, address, cart, order, verified payment
    await request(ctx.app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ name: "Footwear", active: true })
      .expect(200);

    const prod = await request(ctx.app)
      .post("/api/products")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        name: "Court Sneaker",
        price: 2000,
        categoryName: "Footwear",
        quantity: 10,
        isActive: true,
      })
      .expect(200);

    const addr = await request(ctx.app)
      .post("/api/addresses")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({
        street: "Brigade Road",
        city: "Bengaluru",
        state: "KA",
        pinCode: "560001",
      })
      .expect(200);

    await request(ctx.app)
      .post(`/api/cart/add?productId=${prod.body.id}&quantity=2`)
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(200);

    const order = await request(ctx.app)
      .post(`/api/orders?addressId=${addr.body.id}`)
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(200);

    const pay = await request(ctx.app)
      .post(`/api/payments?orderId=${order.body.id}`)
      .set("Authorization", `Bearer ${customer.token}`)
      .expect(200);

    await request(ctx.app)
      .post("/api/payments/verify")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({
        razorpayOrderId: pay.body.razorpayOrderId,
        razorpayPaymentId: "pay_dash_1",
        razorpaySignature: signRazorpay(pay.body.razorpayOrderId, "pay_dash_1"),
      })
      .expect(200);

    // Dashboard totals
    const totals = await request(ctx.app)
      .get("/api/admin/dashboard/totals")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(totals.body).toMatchObject({
      totalProducts: 1,
      totalOrders: 1,
      pendingOrders: 0,
      confirmedOrders: 1,
      deliveredOrders: 0,
      cancelledOrders: 0,
      totalRevenue: 4000,
    });

    const todaySales = await request(ctx.app)
      .get("/api/admin/dashboard/sales/today")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(todaySales.body).toBe(4000);

    const monthlySales = await request(ctx.app)
      .get("/api/admin/dashboard/sales/monthly")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(monthlySales.body).toBe(4000);

    const totalRev = await request(ctx.app)
      .get("/api/admin/dashboard/sales/total-revenue")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(totalRev.body).toBe(4000);

    const recentOrders = await request(ctx.app)
      .get("/api/admin/dashboard/recent-orders?limit=5")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(recentOrders.body).toHaveLength(1);

    const byStatus = await request(ctx.app)
      .get("/api/admin/dashboard/orders/status/ORDERED")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(byStatus.body).toHaveLength(1);

    const paymentById = await request(ctx.app)
      .get(`/api/payments/${pay.body.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(paymentById.body.id).toBe(pay.body.id);

    const today = new Date().toISOString().slice(0, 10);
    // Works with Spring Boot param names (start, end)
    const betweenSpring = await request(ctx.app)
      .get(`/api/admin/dashboard/orders/between?start=${today}&end=${today}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(betweenSpring.body).toHaveLength(1);

    // Also works with frontend param names (startDate, endDate)
    const betweenFrontend = await request(ctx.app)
      .get(`/api/admin/dashboard/orders/between?startDate=${today}&endDate=${today}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(betweenFrontend.body).toHaveLength(1);

    // Admin Users management
    const users = await request(ctx.app)
      .get("/api/admin/users")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(users.body).toHaveLength(2);

    // Cannot delete own admin account -> 400
    await request(ctx.app)
      .delete(`/api/admin/users/${admin.userId}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(400);

    // Promote and delete customer -> orders remain decoupled
    const promoted = await request(ctx.app)
      .put(`/api/admin/users/${customer.userId}/role?role=ADMIN`)
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(promoted.body.role).toBe("ADMIN");

    const delRes = await request(ctx.app)
      .delete(`/api/admin/users/${customer.userId}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(delRes.text).toBe("User deleted successfully");

    // Order is still preserved in database for accounting
    const allOrders = await request(ctx.app)
      .get("/api/orders?page=0&size=10")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    expect(allOrders.body.content).toHaveLength(1);
    expect(allOrders.body.content[0].user).toBeUndefined();
  });

  it("preserves Spring Boot ErrorResponse format, JJWT Base64 token format, and health check", async () => {
    const ctx = createTestContext();

    // ErrorResponse format: { status, message, timestamp }
    const errRes = await request(ctx.app).get("/api/products/9999").expect(404);
    expect(errRes.body).toHaveProperty("status", 404);
    expect(errRes.body).toHaveProperty("message");
    expect(errRes.body).toHaveProperty("timestamp");

    // Health check
    const health = await request(ctx.app).get("/api/health").expect(200);
    expect(health.body.status).toBe("ok");

    // JwtUtils generates and validates tokens with 40-day expiry and sub claim
    const jwtUtils = new JwtUtils(
      "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY="
    );
    const token = jwtUtils.generateToken("desktop@example.com");
    expect(jwtUtils.validateToken(token)).toBe(true);
    expect(jwtUtils.getName(token)).toBe("desktop@example.com");
    expect(jwtUtils.validateToken(`${token}tampered`)).toBe(false);
  });
});
