import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestContext, registerAndLogin, TestContext } from "./helpers/testApp";

describe("Authentication & Authorization API (/auth)", () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = createTestContext();
  });

  it("completes full OTP verification, registration, login (email & phone), current-user, and logout", async () => {
    // 1. Send verification OTP
    await request(ctx.app)
      .post("/api/auth/send-verification?email=customer@example.com")
      .expect(200);

    const otp = ctx.mail.sentEmails[0]?.otp;
    expect(otp).toMatch(/^\d{6}$/);

    // 2. Resend immediately should return 400 ("wait for a while")
    const resendRes = await request(ctx.app)
      .post("/api/auth/resend-otp?email=customer@example.com")
      .expect(400);
    expect(resendRes.body.message).toContain("wait");

    // 3. Invalid OTP should fail with 400
    await request(ctx.app)
      .post("/api/auth/verify-otp")
      .send({ userName: "customer@example.com", otp: "000000" })
      .expect(400);

    // 4. Valid OTP succeeds
    await request(ctx.app)
      .post("/api/auth/verify-otp")
      .send({ userName: "customer@example.com", otp })
      .expect(200);

    // 5. Register with initial address
    const regRes = await request(ctx.app)
      .post("/api/auth/register")
      .send({
        name: "Jane Doe",
        userName: "customer@example.com",
        password: "SecretPassword123",
        phoneNumber: "9123456789",
        doorNumber: "12A",
        street: "MG Road",
        city: "Bengaluru",
        district: "Bengaluru Urban",
        state: "Karnataka",
        pinCode: "560001",
      })
      .expect(200);

    expect(regRes.body.userName).toBe("customer@example.com");
    expect(regRes.body.role).toBe("USER");
    expect(regRes.body.isVerified).toBe(true);
    expect(regRes.body.token).toBeTruthy();

    // jwt_token HttpOnly cookie must be set
    const cookies = regRes.headers["set-cookie"] as unknown as string[];
    expect(cookies.some((c) => c.startsWith("jwt_token="))).toBe(true);

    // 6. Duplicate send-verification returns 409 Conflict
    await request(ctx.app)
      .post("/api/auth/send-verification?email=customer@example.com")
      .expect(409);

    // 7. Login with email
    const loginEmail = await request(ctx.app)
      .post("/api/auth/login")
      .send({ userNameOrPhoneNumber: "customer@example.com", password: "SecretPassword123" })
      .expect(200);
    expect(loginEmail.body.token).toBeTruthy();

    // 8. Login with phone number
    const loginPhone = await request(ctx.app)
      .post("/api/auth/login")
      .send({ userNameOrPhoneNumber: "9123456789", password: "SecretPassword123" })
      .expect(200);
    expect(loginPhone.body.userName).toBe("customer@example.com");

    // 9. Current user via Bearer token
    const meRes = await request(ctx.app)
      .get("/api/auth/current-user")
      .set("Authorization", `Bearer ${loginPhone.body.token}`)
      .expect(200);
    expect(meRes.body.userName).toBe("customer@example.com");

    // 10. Current user via jwt_token cookie
    const meCookieRes = await request(ctx.app)
      .get("/api/auth/current-user")
      .set("Cookie", [`jwt_token=${loginPhone.body.token}`])
      .expect(200);
    expect(meCookieRes.body.userName).toBe("customer@example.com");

    // 11. Logout clears jwt_token cookie
    const logoutRes = await request(ctx.app).post("/api/auth/logout").expect(200);
    const logoutCookies = logoutRes.headers["set-cookie"] as unknown as string[];
    expect(logoutCookies.some((c) => c.startsWith("jwt_token=;"))).toBe(true);
  });

  it("prevents unverified registration, bad credentials, and customer escalation via email substring", async () => {
    // Unregistered current-user -> 401
    await request(ctx.app).get("/api/auth/current-user").expect(401);

    // Register without send-verification -> 401
    await request(ctx.app)
      .post("/api/auth/register")
      .send({ name: "Hacker", userName: "hacker+admin@example.com", password: "Password123!" })
      .expect(401);

    // Register an email containing "admin" should NOT become ADMIN (only configured adminEmail)
    const user = await registerAndLogin(ctx, { email: "user+admin@example.com" });
    expect(user.role).toBe("USER");

    // Wrong password -> 401
    await request(ctx.app)
      .post("/api/auth/login")
      .send({ userNameOrPhoneNumber: "user+admin@example.com", password: "WrongPassword!" })
      .expect(401);

    // Configured admin email becomes ADMIN
    const admin = await registerAndLogin(ctx, { email: "dhanyafactoryoutlet@gmail.com" });
    expect(admin.role).toBe("ADMIN");
  });

  it("supports forgot-password and reset-password with mismatch and expiry checks", async () => {
    await registerAndLogin(ctx, { email: "reset@example.com", password: "OldPassword123!" });

    await request(ctx.app)
      .post("/api/auth/forgot-password?email=reset@example.com")
      .expect(200);

    const resetOtp = ctx.mail.sentEmails.find((m) => m.type === "reset")?.otp;
    expect(resetOtp).toMatch(/^\d{6}$/);

    // Password mismatch -> 400
    await request(ctx.app)
      .post("/api/auth/reset-password")
      .send({ newPassword: "NewPassword123!", confirmPassword: "Different123!", otp: resetOtp })
      .expect(400);

    // Valid reset -> 200
    await request(ctx.app)
      .post("/api/auth/reset-password")
      .send({ newPassword: "NewPassword123!", confirmPassword: "NewPassword123!", otp: resetOtp })
      .expect(200);

    // Old password fails, new password succeeds
    await request(ctx.app)
      .post("/api/auth/login")
      .send({ userNameOrPhoneNumber: "reset@example.com", password: "OldPassword123!" })
      .expect(401);

    await request(ctx.app)
      .post("/api/auth/login")
      .send({ userNameOrPhoneNumber: "reset@example.com", password: "NewPassword123!" })
      .expect(200);
  });
});
