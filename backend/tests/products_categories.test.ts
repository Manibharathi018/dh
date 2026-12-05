import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestContext, registerAndLogin, TestContext } from "./helpers/testApp";

describe("Categories & Products API (/categories, /products)", () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    ctx = createTestContext();
    const admin = await registerAndLogin(ctx, { email: "dhanyafactoryoutlet@gmail.com" });
    adminToken = admin.token;
    const customer = await registerAndLogin(ctx, { email: "shopper@example.com" });
    userToken = customer.token;
  });

  it("enforces ADMIN authorization on category and product mutations", async () => {
    await request(ctx.app)
      .post("/api/categories")
      .send({ name: "Men", active: true })
      .expect(401);

    await request(ctx.app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "Men", active: true })
      .expect(403);

    await request(ctx.app)
      .post("/api/products")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "Shirt", price: 999, categoryName: "Men" })
      .expect(403);
  });

  it("handles category hierarchy, slug generation, duplicate conflict, and delete guards", async () => {
    const parentRes = await request(ctx.app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Men Apparel",
        description: "Menswear",
        address: "https://res.cloudinary.com/demo/image/upload/men.jpg",
        active: true,
      })
      .expect(200);
    expect(parentRes.body.slug).toBe("men-apparel");

    // Duplicate category (case-insensitive) -> 409
    await request(ctx.app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "men apparel", active: true })
      .expect(409);

    // Create subcategory
    const subRes = await request(ctx.app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Shirts",
        parentId: parentRes.body.id,
        active: true,
      })
      .expect(200);
    expect(subRes.body.parentId).toBe(parentRes.body.id);
    expect(subRes.body.parentName).toBe("Men Apparel");

    // Cannot delete parent while it has subcategories -> 400
    await request(ctx.app)
      .delete(`/api/categories/${parentRes.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(400);

    // Deactivate & Activate subcategory
    const deact = await request(ctx.app)
      .put(`/api/categories/${subRes.body.id}/deactivate`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    expect(deact.body.active).toBe(false);

    const activeList = await request(ctx.app).get("/api/categories/active").expect(200);
    expect(activeList.body.map((c: any) => c.name)).toEqual(["Men Apparel"]);

    await request(ctx.app)
      .put(`/api/categories/${subRes.body.id}/activate`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    // Paged categories
    const paged = await request(ctx.app).get("/api/categories/page?page=0&size=1").expect(200);
    expect(paged.body.content).toHaveLength(1);
    expect(paged.body.totalElements).toBe(2);
    expect(paged.body.totalPages).toBe(2);
  });

  it("supports full product lifecycle including 3XL/4XL dress sizes, shoe sizes, filtering, search, stats, and soft delete", async () => {
    const parent = await request(ctx.app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Men", active: true })
      .expect(200);

    const sub = await request(ctx.app)
      .post("/api/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Shirts", parentId: parent.body.id, active: true })
      .expect(200);

    const prodRes = await request(ctx.app)
      .post("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Premium Silk Shirt",
        price: 1999,
        discountPercentage: 20,
        categoryName: "Shirts",
        description: "Pure silk tailored shirt",
        images: "https://res.cloudinary.com/demo/image/upload/shirt1.jpg",
        hasDressSizes: true,
        sizeSQuantity: 2,
        sizeMQuantity: 4,
        sizeLQuantity: 5,
        sizeXLQuantity: 3,
        sizeXXLQuantity: 2,
        size3XLQuantity: 7,
        size4XLQuantity: 4,
        quantity: 27,
        featured: true,
        isActive: true,
        brand: "DFO",
      })
      .expect(200);

    const prodId = prodRes.body.id;
    expect(prodRes.body.size3XLQuantity).toBe(7);
    expect(prodRes.body.size4XLQuantity).toBe(4);

    // Parent category lookup recursively finds subcategory products
    const byParent = await request(ctx.app).get("/api/products/category/Men?page=0&size=10").expect(200);
    expect(byParent.body.content).toHaveLength(1);
    expect(byParent.body.content[0].id).toBe(prodId);

    // Public POST /products/filter must work for anonymous users
    const filtered = await request(ctx.app)
      .post("/api/products/filter?page=0&size=10")
      .send({ minPrice: 1500, maxPrice: 2500, active: true })
      .expect(200);
    expect(filtered.body.content).toHaveLength(1);

    // Search
    const searchRes = await request(ctx.app)
      .get("/api/products/search?query=silk&page=0&size=10")
      .expect(200);
    expect(searchRes.body.content).toHaveLength(1);

    // Featured & Recent
    const featured = await request(ctx.app).get("/api/products/featured").expect(200);
    expect(featured.body).toHaveLength(1);

    const recent = await request(ctx.app).get("/api/products/recent?page=0&size=5").expect(200);
    expect(recent.body.content).toHaveLength(1);

    // Stats endpoints
    const total = await request(ctx.app).get("/api/products/stats/total").expect(200);
    expect(total.body).toBe(1);
    const featCount = await request(ctx.app).get("/api/products/stats/featured/count").expect(200);
    expect(featCount.body).toBe(1);
    const catCount = await request(ctx.app)
      .get(`/api/products/stats/category/${sub.body.id}/count`)
      .expect(200);
    expect(catCount.body).toBe(1);

    // Stock adjustment & unfeature
    const inc = await request(ctx.app)
      .put(`/api/products/${prodId}/increase-stock?quantity=5`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    expect(inc.body.quantity).toBe(32);

    const dec = await request(ctx.app)
      .put(`/api/products/${prodId}/decrease-stock?quantity=10`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    expect(dec.body.quantity).toBe(22);

    const unfeat = await request(ctx.app)
      .put(`/api/products/${prodId}/unfeature`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    expect(unfeat.body.featured).toBe(false);

    // Add product image via multipart upload (uses CloudinaryService)
    const imgUpload = await request(ctx.app)
      .post(`/api/products/${prodId}/image`)
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("file", Buffer.from("fake-image-bytes"), "extra.jpg")
      .expect(200);
    expect(imgUpload.body.images).toContain("uploaded.jpg");

    // Update product & category
    const updatedProd = await request(ctx.app)
      .put("/api/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ id: prodId, name: "Silk Shirt v2", price: 2199, categoryName: "Men" })
      .expect(200);
    expect(updatedProd.body.name).toBe("Silk Shirt v2");
    expect(updatedProd.body.categoryName).toBe("Men");

    // Deactivate & activate product, check stats
    await request(ctx.app)
      .put(`/api/products/${prodId}/deactivate`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    expect((await request(ctx.app).get("/api/products/stats/inactive/count").expect(200)).body).toBe(1);
    expect((await request(ctx.app).get("/api/products/stats/active/count").expect(200)).body).toBe(0);

    await request(ctx.app)
      .put(`/api/products/${prodId}/activate`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    expect((await request(ctx.app).get("/api/products/stats/out-of-stock").expect(200)).body).toBe(0);
    expect((await request(ctx.app).get("/api/products/stats/low-stock/count?threshold=25").expect(200)).body).toBe(1);
    expect((await request(ctx.app).get("/api/products/stats/low-stock?threshold=25").expect(200)).body).toHaveLength(1);

    // Delete product when not referenced by orders
    await request(ctx.app)
      .delete(`/api/products/${prodId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    await request(ctx.app).get(`/api/products/${prodId}`).expect(404);

    // Update & delete empty subcategory
    const updatedSub = await request(ctx.app)
      .put(`/api/categories/${sub.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Formal Shirts", description: "Updated", active: true, parentId: parent.body.id })
      .expect(200);
    expect(updatedSub.body.slug).toBe("formal-shirts");

    await request(ctx.app)
      .delete(`/api/categories/${sub.body.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
  });
});
