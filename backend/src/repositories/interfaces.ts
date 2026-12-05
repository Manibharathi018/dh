import { DbClient } from "../config/database";
import { OrderStatus, PaymentStatus, Role } from "../enums";
import {
  AddressEntity,
  CartEntity,
  CartItemEntity,
  CartItemWithProduct,
  CategoryEntity,
  MediaContentEntity,
  OrderEntity,
  OrderItemEntity,
  PaymentEntity,
  ProductEntity,
  UserEntity,
} from "../models";
import { ProductFilterDTO } from "../dto";

export interface PageableQuery {
  page: number;
  size: number;
  sort?: string;
}

export interface ITransactionRunner {
  withTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
}

export interface IUserRepository {
  findAll(tx?: DbClient): Promise<UserEntity[]>;
  findById(id: number, tx?: DbClient): Promise<UserEntity | null>;
  findByUserName(userName: string, tx?: DbClient): Promise<UserEntity | null>;
  findByUserNameOrPhoneNumber(input: string, tx?: DbClient): Promise<UserEntity | null>;
  findByPasswordResetOtp(otp: string, tx?: DbClient): Promise<UserEntity | null>;
  create(data: Omit<UserEntity, "id">, tx?: DbClient): Promise<UserEntity>;
  update(user: UserEntity, tx?: DbClient): Promise<UserEntity>;
  updateRole(userId: number, role: Role, tx?: DbClient): Promise<UserEntity | null>;
  deleteById(id: number, tx?: DbClient): Promise<void>;
}

export interface IAddressRepository {
  findById(id: number, tx?: DbClient): Promise<AddressEntity | null>;
  findByUserId(userId: number, tx?: DbClient): Promise<AddressEntity[]>;
  findDefaultByUserId(userId: number, tx?: DbClient): Promise<AddressEntity | null>;
  create(data: Omit<AddressEntity, "id">, tx?: DbClient): Promise<AddressEntity>;
  update(address: AddressEntity, tx?: DbClient): Promise<AddressEntity>;
  deleteById(id: number, tx?: DbClient): Promise<void>;
  deleteByUserId(userId: number, tx?: DbClient): Promise<void>;
}

export interface ICategoryRepository {
  findAll(tx?: DbClient): Promise<CategoryEntity[]>;
  findAllPaged(pageable: PageableQuery, tx?: DbClient): Promise<{ content: CategoryEntity[]; totalElements: number }>;
  findById(id: number, tx?: DbClient): Promise<CategoryEntity | null>;
  findByNameIgnoreCase(name: string, tx?: DbClient): Promise<CategoryEntity | null>;
  findBySlug(slug: string, tx?: DbClient): Promise<CategoryEntity | null>;
  findByActive(active: boolean, tx?: DbClient): Promise<CategoryEntity[]>;
  findByParentId(parentId: number, tx?: DbClient): Promise<CategoryEntity[]>;
  existsByNameIgnoreCase(name: string, tx?: DbClient): Promise<boolean>;
  create(data: Omit<CategoryEntity, "id" | "parentName">, tx?: DbClient): Promise<CategoryEntity>;
  update(category: Omit<CategoryEntity, "parentName">, tx?: DbClient): Promise<CategoryEntity>;
  deleteById(id: number, tx?: DbClient): Promise<void>;
}

export interface IProductRepository {
  findAllPaged(pageable: PageableQuery, tx?: DbClient): Promise<{ content: ProductEntity[]; totalElements: number }>;
  findById(id: number, tx?: DbClient): Promise<ProductEntity | null>;
  searchActive(query: string, pageable: PageableQuery, tx?: DbClient): Promise<{ content: ProductEntity[]; totalElements: number }>;
  findByCategoryIdsAndActive(categoryIds: number[], active: boolean, pageable: PageableQuery, tx?: DbClient): Promise<{ content: ProductEntity[]; totalElements: number }>;
  findFeaturedActive(tx?: DbClient): Promise<ProductEntity[]>;
  findActiveRecent(pageable: PageableQuery, tx?: DbClient): Promise<{ content: ProductEntity[]; totalElements: number }>;
  filterProducts(filter: ProductFilterDTO, pageable: PageableQuery, tx?: DbClient): Promise<{ content: ProductEntity[]; totalElements: number }>;
  create(data: Omit<ProductEntity, "id" | "categoryName" | "createdAt">, tx?: DbClient): Promise<ProductEntity>;
  update(product: Omit<ProductEntity, "categoryName">, tx?: DbClient): Promise<ProductEntity>;
  deleteById(id: number, tx?: DbClient): Promise<void>;
  countAll(tx?: DbClient): Promise<number>;
  countByQuantityLessThanEqual(qty: number, tx?: DbClient): Promise<number>;
  findByQuantityLessThanEqual(qty: number, tx?: DbClient): Promise<ProductEntity[]>;
  countByIsActive(isActive: boolean, tx?: DbClient): Promise<number>;
  countByFeaturedTrue(tx?: DbClient): Promise<number>;
  countByCategoryId(categoryId: number, tx?: DbClient): Promise<number>;
  decreaseStock(productId: number, qty: number, size: string | null, tx?: DbClient): Promise<number>;
  increaseStock(productId: number, qty: number, size: string | null, tx?: DbClient): Promise<number>;
}

export interface ICartRepository {
  findById(id: number, tx?: DbClient): Promise<CartEntity | null>;
  findByUserId(userId: number, tx?: DbClient): Promise<CartEntity | null>;
  findByGuestId(guestId: string, tx?: DbClient): Promise<CartEntity | null>;
  create(data: { userId: number | null; guestId: string | null; numberOfProducts: number; totalAmount: number }, tx?: DbClient): Promise<CartEntity>;
  updateTotals(cartId: number, numberOfProducts: number, totalAmount: number, tx?: DbClient): Promise<void>;
  assignToUser(cartId: number, userId: number, tx?: DbClient): Promise<void>;
  deleteById(id: number, tx?: DbClient): Promise<void>;
}

export interface ICartItemsRepository {
  findById(id: number, tx?: DbClient): Promise<CartItemWithProduct | null>;
  findByCartId(cartId: number, tx?: DbClient): Promise<CartItemWithProduct[]>;
  create(data: Omit<CartItemEntity, "id">, tx?: DbClient): Promise<CartItemEntity>;
  update(id: number, quantity: number, price: number, cartId?: number, tx?: DbClient): Promise<void>;
  deleteById(id: number, tx?: DbClient): Promise<void>;
  deleteByCartId(cartId: number, tx?: DbClient): Promise<void>;
}

export interface IOrderRepository {
  findById(id: number, tx?: DbClient): Promise<OrderEntity | null>;
  findByUserIdOrderByPlacedAtDesc(userId: number, tx?: DbClient): Promise<OrderEntity[]>;
  findAllPaged(pageable: PageableQuery, tx?: DbClient): Promise<{ content: OrderEntity[]; totalElements: number }>;
  findRecent(limit: number, tx?: DbClient): Promise<OrderEntity[]>;
  findByOrderStatus(status: OrderStatus, tx?: DbClient): Promise<OrderEntity[]>;
  findByPlacedAtBetween(start: Date, end: Date, tx?: DbClient): Promise<OrderEntity[]>;
  countAll(tx?: DbClient): Promise<number>;
  countByOrderStatus(status: OrderStatus, tx?: DbClient): Promise<number>;
  sumTotalPriceByOrderStatus(status: OrderStatus, tx?: DbClient): Promise<number>;
  sumTotalPriceByOrderStatusAndPlacedAtBetween(status: OrderStatus, start: Date, end: Date, tx?: DbClient): Promise<number>;
  create(
    order: Omit<OrderEntity, "id" | "user" | "orderItems" | "payment">,
    items: Omit<OrderItemEntity, "id" | "orderId">[],
    tx?: DbClient
  ): Promise<OrderEntity>;
  updateStatus(id: number, status: OrderStatus, tx?: DbClient): Promise<void>;
  decoupleUser(userId: number, tx?: DbClient): Promise<void>;
  deleteById(id: number, tx?: DbClient): Promise<void>;
}

export interface IPaymentRepository {
  findById(id: number, tx?: DbClient): Promise<PaymentEntity | null>;
  findByOrderId(orderId: number, tx?: DbClient): Promise<PaymentEntity | null>;
  findByRazorPayOrderId(razorPayOrderId: string, tx?: DbClient): Promise<PaymentEntity | null>;
  findByUserId(userId: number, tx?: DbClient): Promise<PaymentEntity[]>;
  create(data: Omit<PaymentEntity, "id">, tx?: DbClient): Promise<PaymentEntity>;
  updateVerification(
    id: number,
    status: PaymentStatus,
    razorPayPaymentId: string | null,
    razorPaySignature: string | null,
    tx?: DbClient
  ): Promise<PaymentEntity>;
}

export interface IMediaContentRepository {
  findById(id: number, tx?: DbClient): Promise<MediaContentEntity | null>;
  findBanners(tx?: DbClient): Promise<MediaContentEntity[]>;
  findReviewVideos(tx?: DbClient): Promise<MediaContentEntity[]>;
  findExperienceCollection(tx?: DbClient): Promise<MediaContentEntity[]>;
  create(data: Omit<MediaContentEntity, "id">, tx?: DbClient): Promise<MediaContentEntity>;
  deleteById(id: number, tx?: DbClient): Promise<boolean>;
}
