import { DbClient } from "../../src/config/database";
import { ProductFilterDTO } from "../../src/dto";
import { OrderStatus, PaymentStatus, Role } from "../../src/enums";
import {
  AddressEntity,
  CartEntity,
  CartItemEntity,
  CartItemWithProduct,
  CategoryEntity,
  MediaContentEntity,
  OrderEntity,
  OrderItemEntity,
  OrderItemWithProduct,
  PaymentEntity,
  ProductEntity,
  UserEntity,
} from "../../src/models";
import {
  IAddressRepository,
  ICartItemsRepository,
  ICartRepository,
  ICategoryRepository,
  IMediaContentRepository,
  IOrderRepository,
  IPaymentRepository,
  IProductRepository,
  ITransactionRunner,
  IUserRepository,
  PageableQuery,
} from "../../src/repositories/interfaces";

interface DbStore {
  seq: Record<string, number>;
  users: UserEntity[];
  addresses: AddressEntity[];
  categories: CategoryEntity[];
  products: ProductEntity[];
  carts: CartEntity[];
  cartItems: CartItemEntity[];
  orders: OrderEntity[];
  orderItems: OrderItemEntity[];
  payments: PaymentEntity[];
  media: MediaContentEntity[];
}

function createEmptyStore(): DbStore {
  return {
    seq: {
      users: 0,
      addresses: 0,
      categories: 0,
      products: 0,
      carts: 0,
      cartItems: 0,
      orders: 0,
      orderItems: 0,
      payments: 0,
      media: 0,
    },
    users: [],
    addresses: [],
    categories: [],
    products: [],
    carts: [],
    cartItems: [],
    orders: [],
    orderItems: [],
    payments: [],
    media: [],
  };
}

export class InMemoryDatabase implements ITransactionRunner {
  public store: DbStore = createEmptyStore();

  public nextId(table: string): number {
    this.store.seq[table] = (this.store.seq[table] || 0) + 1;
    return this.store.seq[table];
  }

  public async withTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    const snapshot = structuredClone(this.store);
    try {
      return await fn({} as DbClient);
    } catch (err) {
      this.store = snapshot;
      throw err;
    }
  }

  public createRepositories() {
    const db = this;

    const userRepository: IUserRepository = {
      async findAll() {
        return db.store.users.map((u) => ({ ...u }));
      },
      async findById(id) {
        const u = db.store.users.find((x) => x.id === id);
        return u ? { ...u } : null;
      },
      async findByUserName(userName) {
        const u = db.store.users.find((x) => x.userName === userName);
        return u ? { ...u } : null;
      },
      async findByUserNameOrPhoneNumber(input) {
        const u = db.store.users.find(
          (x) => x.userName === input || x.phoneNumber === input
        );
        return u ? { ...u } : null;
      },
      async findByPasswordResetOtp(otp) {
        const u = db.store.users.find((x) => x.passwordResetOtp === otp);
        return u ? { ...u } : null;
      },
      async create(data) {
        const created: UserEntity = { id: db.nextId("users"), ...data };
        db.store.users.push(created);
        return { ...created };
      },
      async update(user) {
        const idx = db.store.users.findIndex((x) => x.id === user.id);
        if (idx >= 0) db.store.users[idx] = { ...user };
        return { ...user };
      },
      async updateRole(userId, role: Role) {
        const u = db.store.users.find((x) => x.id === userId);
        if (!u) return null;
        u.role = role;
        return { ...u };
      },
      async deleteById(id) {
        db.store.users = db.store.users.filter((x) => x.id !== id);
      },
    };

    const addressRepository: IAddressRepository = {
      async findById(id) {
        const a = db.store.addresses.find((x) => x.id === id);
        return a ? { ...a } : null;
      },
      async findByUserId(userId) {
        return db.store.addresses.filter((x) => x.userId === userId).map((a) => ({ ...a }));
      },
      async findDefaultByUserId(userId) {
        const a = db.store.addresses.find((x) => x.userId === userId && x.defaultAddress);
        return a ? { ...a } : null;
      },
      async create(data) {
        const created: AddressEntity = { id: db.nextId("addresses"), ...data };
        db.store.addresses.push(created);
        return { ...created };
      },
      async update(address) {
        const idx = db.store.addresses.findIndex((x) => x.id === address.id);
        if (idx >= 0) db.store.addresses[idx] = { ...address };
        return { ...address };
      },
      async deleteById(id) {
        db.store.addresses = db.store.addresses.filter((x) => x.id !== id);
      },
      async deleteByUserId(userId) {
        db.store.addresses = db.store.addresses.filter((x) => x.userId !== userId);
      },
    };

    const hydrateCategory = (c: CategoryEntity): CategoryEntity => {
      const parent = c.parentId != null ? db.store.categories.find((p) => p.id === c.parentId) : null;
      return { ...c, parentName: parent ? parent.name : null };
    };

    const categoryRepository: ICategoryRepository = {
      async findAll() {
        return db.store.categories.map(hydrateCategory);
      },
      async findAllPaged(pageable: PageableQuery) {
        const all = db.store.categories.map(hydrateCategory);
        const start = pageable.page * pageable.size;
        return {
          content: all.slice(start, start + pageable.size),
          totalElements: all.length,
        };
      },
      async findById(id) {
        const c = db.store.categories.find((x) => x.id === id);
        return c ? hydrateCategory(c) : null;
      },
      async findByNameIgnoreCase(name) {
        const c = db.store.categories.find((x) => x.name.toLowerCase() === name.toLowerCase());
        return c ? hydrateCategory(c) : null;
      },
      async findBySlug(slug) {
        const c = db.store.categories.find((x) => x.slug === slug);
        return c ? hydrateCategory(c) : null;
      },
      async findByActive(active) {
        return db.store.categories.filter((x) => x.active === active).map(hydrateCategory);
      },
      async findByParentId(parentId) {
        return db.store.categories.filter((x) => x.parentId === parentId).map(hydrateCategory);
      },
      async existsByNameIgnoreCase(name) {
        return db.store.categories.some((x) => x.name.toLowerCase() === name.toLowerCase());
      },
      async create(data) {
        const created: CategoryEntity = { id: db.nextId("categories"), ...data };
        db.store.categories.push(created);
        return hydrateCategory(created);
      },
      async update(cat) {
        const idx = db.store.categories.findIndex((x) => x.id === cat.id);
        if (idx >= 0) db.store.categories[idx] = { ...cat };
        return hydrateCategory(cat);
      },
      async deleteById(id) {
        db.store.categories = db.store.categories.filter((x) => x.id !== id);
      },
    };

    const hydrateProduct = (p: ProductEntity): ProductEntity => {
      const cat = p.categoryId != null ? db.store.categories.find((c) => c.id === p.categoryId) : null;
      return { ...p, categoryName: cat ? cat.name : null };
    };

    const pageSlice = <T>(items: T[], pageable: PageableQuery) => {
      const start = pageable.page * pageable.size;
      return {
        content: items.slice(start, start + pageable.size),
        totalElements: items.length,
      };
    };

    const productRepository: IProductRepository = {
      async findAllPaged(pageable) {
        return pageSlice(db.store.products.map(hydrateProduct), pageable);
      },
      async findById(id) {
        const p = db.store.products.find((x) => x.id === id);
        return p ? hydrateProduct(p) : null;
      },
      async searchActive(query, pageable) {
        const q = query.toLowerCase();
        const filtered = db.store.products
          .map(hydrateProduct)
          .filter(
            (p) =>
              p.isActive &&
              (p.name.toLowerCase().includes(q) ||
                (p.categoryName ?? "").toLowerCase().includes(q) ||
                (p.description ?? "").toLowerCase().includes(q))
          );
        return pageSlice(filtered, pageable);
      },
      async findByCategoryIdsAndActive(categoryIds, active, pageable) {
        const filtered = db.store.products
          .filter((p) => p.categoryId != null && categoryIds.includes(p.categoryId) && p.isActive === active)
          .map(hydrateProduct);
        return pageSlice(filtered, pageable);
      },
      async findFeaturedActive() {
        return db.store.products.filter((p) => p.featured && p.isActive).map(hydrateProduct);
      },
      async findActiveRecent(pageable) {
        const filtered = db.store.products
          .filter((p) => p.isActive)
          .map(hydrateProduct)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        return pageSlice(filtered, pageable);
      },
      async filterProducts(filter: ProductFilterDTO, pageable) {
        const filtered = db.store.products.map(hydrateProduct).filter((p) => {
          if (filter.category && (p.categoryName ?? "").toLowerCase() !== filter.category.toLowerCase())
            return false;
          if (filter.minPrice != null && p.price < filter.minPrice) return false;
          if (filter.maxPrice != null && p.price > filter.maxPrice) return false;
          if (filter.active != null && p.isActive !== filter.active) return false;
          if (filter.brand && (p.brand ?? "").toLowerCase() !== filter.brand.toLowerCase()) return false;
          if (filter.featured != null && p.featured !== filter.featured) return false;
          if (filter.keyword) {
            const q = filter.keyword.toLowerCase();
            if (
              !p.name.toLowerCase().includes(q) &&
              !(p.description ?? "").toLowerCase().includes(q) &&
              !(p.categoryName ?? "").toLowerCase().includes(q)
            ) {
              return false;
            }
          }
          if (filter.inStock) {
            const total =
              p.quantity +
              p.sizeSQuantity +
              p.sizeMQuantity +
              p.sizeLQuantity +
              p.sizeXLQuantity +
              p.sizeXXLQuantity +
              p.size3XLQuantity +
              p.size4XLQuantity +
              p.size7Quantity +
              p.size8Quantity +
              p.size9Quantity +
              p.size10Quantity +
              p.size11Quantity +
              p.size12Quantity +
              p.size13Quantity;
            if (total <= 0) return false;
          }
          return true;
        });
        return pageSlice(filtered, pageable);
      },
      async create(data) {
        const created: ProductEntity = {
          id: db.nextId("products"),
          ...data,
          createdAt: new Date(),
        };
        db.store.products.push(created);
        return hydrateProduct(created);
      },
      async update(product) {
        const idx = db.store.products.findIndex((x) => x.id === product.id);
        if (idx >= 0) db.store.products[idx] = { ...product };
        return hydrateProduct(product);
      },
      async deleteById(id) {
        const referencedByOrder = db.store.orderItems.some((oi) => oi.productId === id);
        if (referencedByOrder) {
          throw new Error("FK constraint: product referenced by order_item");
        }
        db.store.products = db.store.products.filter((x) => x.id !== id);
      },
      async countAll() {
        return db.store.products.length;
      },
      async countByQuantityLessThanEqual(qty) {
        return db.store.products.filter((p) => p.quantity <= qty).length;
      },
      async findByQuantityLessThanEqual(qty) {
        return db.store.products.filter((p) => p.quantity <= qty).map(hydrateProduct);
      },
      async countByIsActive(isActive) {
        return db.store.products.filter((p) => p.isActive === isActive).length;
      },
      async countByFeaturedTrue() {
        return db.store.products.filter((p) => p.featured).length;
      },
      async countByCategoryId(categoryId) {
        return db.store.products.filter((p) => p.categoryId === categoryId).length;
      },
      async decreaseStock(productId, qty, size) {
        const p = db.store.products.find((x) => x.id === productId);
        if (!p) return 0;
        const field = resolveInMemSizeField(p, size);
        if (!field) return 0;
        const curr = Number(p[field]);
        if (curr < qty) return 0;
        (p as unknown as Record<string, unknown>)[field] = curr - qty;
        return 1;
      },
      async increaseStock(productId, qty, size) {
        const p = db.store.products.find((x) => x.id === productId);
        if (!p) return 0;
        const field = resolveInMemSizeField(p, size);
        if (!field) return 0;
        (p as unknown as Record<string, unknown>)[field] = Number(p[field]) + qty;
        return 1;
      },
    };

    const hydrateCart = (cart: CartEntity): CartEntity => {
      const items: CartItemWithProduct[] = db.store.cartItems
        .filter((ci) => ci.cartId === cart.id)
        .map((ci) => {
          const p = db.store.products.find((pr) => pr.id === ci.productId)!;
          return { ...ci, product: hydrateProduct(p) };
        });
      return { ...cart, items };
    };

    const cartRepository: ICartRepository = {
      async findById(id) {
        const c = db.store.carts.find((x) => x.id === id);
        return c ? hydrateCart(c) : null;
      },
      async findByUserId(userId) {
        const c = db.store.carts.find((x) => x.userId === userId);
        return c ? hydrateCart(c) : null;
      },
      async findByGuestId(guestId) {
        const c = db.store.carts.find((x) => x.guestId === guestId);
        return c ? hydrateCart(c) : null;
      },
      async create(data) {
        const created: CartEntity = { id: db.nextId("carts"), ...data, items: [] };
        db.store.carts.push(created);
        return { ...created };
      },
      async updateTotals(cartId, numberOfProducts, totalAmount) {
        const c = db.store.carts.find((x) => x.id === cartId);
        if (c) {
          c.numberOfProducts = numberOfProducts;
          c.totalAmount = totalAmount;
        }
      },
      async assignToUser(cartId, userId) {
        const c = db.store.carts.find((x) => x.id === cartId);
        if (c) {
          c.userId = userId;
          c.guestId = null;
        }
      },
      async deleteById(id) {
        db.store.cartItems = db.store.cartItems.filter((ci) => ci.cartId !== id);
        db.store.carts = db.store.carts.filter((c) => c.id !== id);
      },
    };

    const cartItemsRepository: ICartItemsRepository = {
      async findById(id) {
        const ci = db.store.cartItems.find((x) => x.id === id);
        if (!ci) return null;
        const p = db.store.products.find((pr) => pr.id === ci.productId)!;
        return { ...ci, product: hydrateProduct(p) };
      },
      async findByCartId(cartId) {
        return db.store.cartItems
          .filter((x) => x.cartId === cartId)
          .map((ci) => {
            const p = db.store.products.find((pr) => pr.id === ci.productId)!;
            return { ...ci, product: hydrateProduct(p) };
          });
      },
      async create(data) {
        const created: CartItemEntity = { id: db.nextId("cartItems"), ...data };
        db.store.cartItems.push(created);
        return { ...created };
      },
      async update(id, quantity, price, cartId) {
        const ci = db.store.cartItems.find((x) => x.id === id);
        if (ci) {
          ci.quantity = quantity;
          ci.price = price;
          if (cartId !== undefined) ci.cartId = cartId;
        }
      },
      async deleteById(id) {
        db.store.cartItems = db.store.cartItems.filter((x) => x.id !== id);
      },
      async deleteByCartId(cartId) {
        db.store.cartItems = db.store.cartItems.filter((x) => x.cartId !== cartId);
      },
    };

    const hydrateOrder = (order: OrderEntity): OrderEntity => {
      const items: OrderItemWithProduct[] = db.store.orderItems
        .filter((oi) => oi.orderId === order.id)
        .map((oi) => {
          const p = db.store.products.find((pr) => pr.id === oi.productId)!;
          return { ...oi, product: hydrateProduct(p) };
        });
      const payment = db.store.payments.find((p) => p.orderId === order.id) ?? null;
      const user = order.userId != null ? db.store.users.find((u) => u.id === order.userId) ?? null : null;
      return {
        ...order,
        orderItems: items,
        payment: payment ? { ...payment } : null,
        user: user ? { ...user } : null,
      };
    };

    const orderRepository: IOrderRepository = {
      async findById(id) {
        const o = db.store.orders.find((x) => x.id === id);
        return o ? hydrateOrder(o) : null;
      },
      async findByUserIdOrderByPlacedAtDesc(userId) {
        return db.store.orders
          .filter((o) => o.userId === userId)
          .sort((a, b) => b.placedAt.getTime() - a.placedAt.getTime())
          .map(hydrateOrder);
      },
      async findAllPaged(pageable) {
        const sorted = [...db.store.orders]
          .sort((a, b) => b.placedAt.getTime() - a.placedAt.getTime())
          .map(hydrateOrder);
        return pageSlice(sorted, pageable);
      },
      async findRecent(limit) {
        return [...db.store.orders]
          .sort((a, b) => b.placedAt.getTime() - a.placedAt.getTime())
          .slice(0, limit)
          .map(hydrateOrder);
      },
      async findByOrderStatus(status: OrderStatus) {
        return db.store.orders.filter((o) => o.orderStatus === status).map(hydrateOrder);
      },
      async findByPlacedAtBetween(start, end) {
        return db.store.orders
          .filter((o) => o.placedAt >= start && o.placedAt <= end)
          .map(hydrateOrder);
      },
      async countAll() {
        return db.store.orders.length;
      },
      async countByOrderStatus(status) {
        return db.store.orders.filter((o) => o.orderStatus === status).length;
      },
      async sumTotalPriceByOrderStatus(status) {
        return db.store.orders
          .filter((o) => o.orderStatus === status)
          .reduce((acc, o) => acc + o.totalPrice, 0);
      },
      async sumTotalPriceByOrderStatusAndPlacedAtBetween(status, start, end) {
        return db.store.orders
          .filter((o) => o.orderStatus === status && o.placedAt >= start && o.placedAt < end)
          .reduce((acc, o) => acc + o.totalPrice, 0);
      },
      async create(order, items) {
        const created: OrderEntity = { id: db.nextId("orders"), ...order };
        db.store.orders.push(created);
        for (const it of items) {
          db.store.orderItems.push({
            id: db.nextId("orderItems"),
            orderId: created.id,
            ...it,
          });
        }
        return hydrateOrder(created);
      },
      async updateStatus(id, status) {
        const o = db.store.orders.find((x) => x.id === id);
        if (o) o.orderStatus = status;
      },
      async decoupleUser(userId) {
        for (const o of db.store.orders) {
          if (o.userId === userId) o.userId = null;
        }
      },
      async deleteById(id) {
        db.store.payments = db.store.payments.filter((p) => p.orderId !== id);
        db.store.orderItems = db.store.orderItems.filter((oi) => oi.orderId !== id);
        db.store.orders = db.store.orders.filter((o) => o.id !== id);
      },
    };

    const paymentRepository: IPaymentRepository = {
      async findById(id) {
        const p = db.store.payments.find((x) => x.id === id);
        return p ? { ...p } : null;
      },
      async findByOrderId(orderId) {
        const p = db.store.payments.find((x) => x.orderId === orderId);
        return p ? { ...p } : null;
      },
      async findByRazorPayOrderId(razorPayOrderId) {
        const p = db.store.payments.find((x) => x.razorPayOrderId === razorPayOrderId);
        return p ? { ...p } : null;
      },
      async findByUserId(userId) {
        const userOrderIds = new Set(
          db.store.orders.filter((o) => o.userId === userId).map((o) => o.id)
        );
        return db.store.payments
          .filter((p) => p.orderId != null && userOrderIds.has(p.orderId))
          .map((p) => ({ ...p }));
      },
      async create(data) {
        const created: PaymentEntity = { id: db.nextId("payments"), ...data };
        db.store.payments.push(created);
        return { ...created };
      },
      async updateVerification(id, status: PaymentStatus, razorPayPaymentId, razorPaySignature) {
        const p = db.store.payments.find((x) => x.id === id)!;
        p.paymentStatus = status;
        if (razorPayPaymentId !== null) p.razorPayPaymentId = razorPayPaymentId;
        if (razorPaySignature !== null) p.razorPaySignature = razorPaySignature;
        return { ...p };
      },
    };

    const mediaContentRepository: IMediaContentRepository = {
      async findById(id) {
        const m = db.store.media.find((x) => x.id === id);
        return m ? { ...m } : null;
      },
      async findBanners() {
        return db.store.media.filter((x) => x.isbannerimage).map((m) => ({ ...m }));
      },
      async findReviewVideos() {
        return db.store.media.filter((x) => x.isreviewvideo).map((m) => ({ ...m }));
      },
      async findExperienceCollection() {
        return db.store.media.filter((x) => x.isexperiencecollection).map((m) => ({ ...m }));
      },
      async create(data) {
        const created: MediaContentEntity = { id: db.nextId("media"), ...data };
        db.store.media.push(created);
        return { ...created };
      },
      async deleteById(id) {
        const before = db.store.media.length;
        db.store.media = db.store.media.filter((x) => x.id !== id);
        return db.store.media.length < before;
      },
    };

    return {
      txRunner: db,
      userRepository,
      addressRepository,
      categoryRepository,
      productRepository,
      cartRepository,
      cartItemsRepository,
      orderRepository,
      paymentRepository,
      mediaContentRepository,
    };
  }
}

function resolveInMemSizeField(
  product: ProductEntity,
  size: string | null
): keyof ProductEntity | null {
  const dressMap: Record<string, keyof ProductEntity> = {
    S: "sizeSQuantity",
    M: "sizeMQuantity",
    L: "sizeLQuantity",
    XL: "sizeXLQuantity",
    XXL: "sizeXXLQuantity",
    "3XL": "size3XLQuantity",
    "4XL": "size4XLQuantity",
  };
  const shoeMap: Record<string, keyof ProductEntity> = {
    "7": "size7Quantity",
    "8": "size8Quantity",
    "9": "size9Quantity",
    "10": "size10Quantity",
    "11": "size11Quantity",
    "12": "size12Quantity",
    "13": "size13Quantity",
  };
  if (product.hasDressSizes) return dressMap[(size ?? "").toUpperCase().trim()] ?? null;
  if (product.hasShoeSizes) return shoeMap[(size ?? "").toUpperCase().trim()] ?? null;
  return "quantity";
}
