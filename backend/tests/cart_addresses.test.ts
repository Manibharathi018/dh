import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestContext, registerAndLogin, TestContext } from "./helpers/testApp";

describe("Cart & Address API (/cart, /addresses)", () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;
  let shirtId: number;
  let shoeId: number;

  beforeEach(async () => {
    ctx = createTestContext();
    adminToken = (await registerAndLogin(ctx, { email: "dhanyafactoryoutlet@gmail.com" })).token;
    userToken = (await registerAndLogin(ctx, { email: "buyer@example.com" })).token;
    otherUserToken = (await registerAndLogin(ctx, { email: "other@example.com" })).token;

    await request(ctx.app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Apparel", active: true })
      .expect(200);

    const shirt = await request(ctx.app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Oxford Shirt",
        price: 1000,
        categoryName: "Apparel",
        hasDressSizes: true,
        sizeMQuantity: 3,
        size3XLQuantity: 2,
        isActive: true,
      })
      .expect(200);
    shirtId = shirt.body.id;

    const shoe = await request(ctx.app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Runner Sneaker",
        price: 2500,
        categoryName: "Apparel",
        hasShoeSizes: true,
        size9Quantity: 2,
        isActive: true,
      })
      .expect(200);
    shoeId = shoe.body.id;
  });

  it("supports guest cart cookie persistence, size validation, and merges guest cart on login", async () => {
    const agent = request.agent(ctx.app);

    // First call creates guest_id cookie automatically
    const emptyCart = await agent.get("/api/cart").expect(200);
    expect(emptyCart.body.cartItems).toEqual([]);

    // Missing size for dress-sized product -> 400
    await agent.post(`/api/cart/add?productId=${shirtId}&quantity=1`).expect(400);

    // Invalid size -> 400
    await agent.post(`/api/cart/add?productId=${shirtId}&quantity=1&size=XS`).expect(400);

    // Valid size 3XL & M
    const add3xl = await agent
      .post(`/api/cart/add?productId=${shirtId}&quantity=2&size=3xl`)
      .expect(200);
    expect(add3xl.body.numberOfProducts).toBe(2);
    expect(add3xl.body.totalAmount).toBe(2000);
    expect(add3xl.body.cartItems[0].size).toBe("3XL");

    // Exceeding stock -> 404 (ProductNotFoundException("Insufficient stock..."))
    await agent.post(`/api/cart/add?productId=${shirtId}&quantity=1&size=3XL`).expect(404);

    // Add shoe size 9 with literal "null" JSON body (Axios null payload regression check)
    await agent
      .post(`/api/cart/add?productId=${shoeId}&quantity=1&size=9`)
      .set("Content-Type", "application/json")
      .send("null")
      .expect(200);

    // User already has size M in their own cart
    await request(ctx.app)
      .post(`/api/cart/add?productId=${shirtId}&quantity=1&size=M`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    // Login via agent (with guest_id cookie) merges guest cart without overwriting size M
    const loginRes = await agent
      .post("/api/auth/login")
      .send({ userNameOrPhoneNumber: "buyer@example.com", password: "Password123!" })
      .expect(200);
    const token = loginRes.body.token;

    const mergedCart = await request(ctx.app)
      .get("/api/cart")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(mergedCart.body.numberOfProducts).toBe(4);
    expect(mergedCart.body.totalAmount).toBe(5500); // 1*1000 (M) + 2*1000 (3XL) + 1*2500 (Shoe 9)
    expect(mergedCart.body.cartItems).toHaveLength(3);

    // Update quantity of size M (which has quantity 1 -> 2) & remove item & clear
    const itemM = mergedCart.body.cartItems.find((i: any) => i.size === "M");
    expect(itemM.quantity).toBe(1);
    const itemId = itemM.id;
    // Invalid or excessive quantity returns 400 (not 500)
    await request(ctx.app)
      .post(`/api/cart/add?productId=${shirtId}&quantity=abc&size=M`)
      .set("Authorization", `Bearer ${token}`)
      .expect(400);

    await request(ctx.app)
      .put(`/api/cart/items/${itemId}?quantity=99`)
      .set("Authorization", `Bearer ${token}`)
      .expect(400);

    const updated = await request(ctx.app)
      .put(`/api/cart/items/${itemId}?quantity=2`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(updated.body.numberOfProducts).toBe(5);

    const afterRemove = await request(ctx.app)
      .delete(`/api/cart/items/${itemId}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(afterRemove.body.cartItems).toHaveLength(2);

    const cleared = await request(ctx.app)
      .delete("/api/cart/clear")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(cleared.body.cartItems).toEqual([]);
    expect(cleared.body.totalAmount).toBe(0);
  });

  it("manages addresses with ownership enforcement and single default address toggling", async () => {
    // Unauthenticated -> 401
    await request(ctx.app).get("/api/addresses/my").expect(401);

    const a1 = await request(ctx.app)
      .post("/api/addresses")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        doorNumber: "10",
        street: "First Street",
        city: "Chennai",
        district: "Chennai",
        state: "TN",
        pinCode: "600001",
        defaultAddress: true,
      })
      .expect(200);

    const a2 = await request(ctx.app)
      .post("/api/addresses")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        doorNumber: "20",
        street: "Second Street",
        city: "Chennai",
        district: "Chennai",
        state: "TN",
        pinCode: "600002",
        defaultAddress: false,
      })
      .expect(200);

    // Set a2 as default -> a1 should become false
    await request(ctx.app)
      .put(`/api/addresses/${a2.body.id}/default`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);

    const mine = await request(ctx.app)
      .get("/api/addresses/my")
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);
    expect(mine.body.find((a: any) => a.id === a1.body.id).defaultAddress).toBe(false);
    expect(mine.body.find((a: any) => a.id === a2.body.id).defaultAddress).toBe(true);

    // Another customer cannot view or modify user's address -> 400 AddressException
    await request(ctx.app)
      .get(`/api/addresses/${a1.body.id}`)
      .set("Authorization", `Bearer ${otherUserToken}`)
      .expect(400);

    await request(ctx.app)
      .put(`/api/addresses/${a1.body.id}`)
      .set("Authorization", `Bearer ${otherUserToken}`)
      .send({ street: "Hacked" })
      .expect(400);

    // Admin CAN view any address
    await request(ctx.app)
      .get(`/api/addresses/${a1.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    // Owner updates and deletes
    const upd = await request(ctx.app)
      .put(`/api/addresses/${a1.body.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ street: "Updated Street", city: "Madurai", state: "TN", pinCode: "625001" })
      .expect(200);
    expect(upd.body.street).toBe("Updated Street");

    await request(ctx.app)
      .delete(`/api/addresses/${a1.body.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .expect(200);
  });
});
