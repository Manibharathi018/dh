import { QueryResultRow } from "pg";
import { OrderStatus, PaymentMethod, PaymentStatus, Role } from "../enums";
import {
  AddressEntity,
  CartEntity,
  CartItemWithProduct,
  CategoryEntity,
  MediaContentEntity,
  OrderEntity,
  OrderItemWithProduct,
  PaymentEntity,
  ProductEntity,
  UserEntity,
} from "../models";

export function toNum(val: unknown, fallback = 0): number {
  if (val === null || val === undefined) return fallback;
  const n = Number(val);
  return Number.isNaN(n) ? fallback : n;
}

export function toNullableNum(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  const n = Number(val);
  return Number.isNaN(n) ? null : n;
}

export function toDate(val: unknown): Date {
  if (val instanceof Date) return val;
  if (typeof val === "string" || typeof val === "number") return new Date(val);
  return new Date();
}

export function toNullableDate(val: unknown): Date | null {
  if (val === null || val === undefined) return null;
  return toDate(val);
}

export function mapUserRow(row: QueryResultRow): UserEntity {
  return {
    id: toNum(row.id),
    name: (row.name as string | null) ?? null,
    userName: String(row.user_name),
    password: (row.password as string | null) ?? null,
    role: (row.role as Role) || Role.USER,
    isVerified: Boolean(row.is_verified),
    registrationCompleted: Boolean(row.registration_completed),
    phoneNumber: (row.phone_number as string | null) ?? null,
    emailVerificationOtp: (row.email_verification_otp as string | null) ?? null,
    emailVerificationOtpExpiry: toNullableDate(row.email_verification_otp_expiry),
    passwordResetOtp: (row.password_reset_otp as string | null) ?? null,
    passwordResetOtpExpiry: toNullableDate(row.password_reset_otp_expiry),
  };
}

export function mapAddressRow(row: QueryResultRow): AddressEntity {
  return {
    id: toNum(row.id),
    doorNumber: (row.door_number as string | null) ?? null,
    street: (row.street as string | null) ?? null,
    city: (row.city as string | null) ?? null,
    district: (row.district as string | null) ?? null,
    state: (row.state as string | null) ?? null,
    pinCode: (row.pin_code as string | null) ?? null,
    userId: toNullableNum(row.users_address),
    defaultAddress: Boolean(row.default_address),
  };
}

export function mapCategoryRow(row: QueryResultRow): CategoryEntity {
  return {
    id: toNum(row.id),
    name: String(row.name),
    slug: (row.slug as string | null) ?? null,
    parentId: toNullableNum(row.parent_id),
    parentName: (row.parent_name as string | null) ?? null,
    description: (row.description as string | null) ?? null,
    imageUrl: (row.image_url as string | null) ?? null,
    address: (row.address as string | null) ?? null,
    active: row.active === null || row.active === undefined ? true : Boolean(row.active),
  };
}

export function mapProductRow(row: QueryResultRow, prefix = ""): ProductEntity {
  const g = (col: string) => row[`${prefix}${col}`];
  return {
    id: toNum(g("id")),
    name: String(g("name")),
    price: toNum(g("price")),
    discountPercentage: toNum(g("discount_percentage")),
    images: (g("images") as string | null) ?? null,
    description: (g("description") as string | null) ?? null,
    quantity: toNum(g("quantity")),
    isActive: g("is_active") === null || g("is_active") === undefined ? true : Boolean(g("is_active")),
    categoryId: toNullableNum(g("category_id")),
    categoryName: (row.category_name as string | null) ?? null,
    featured: Boolean(g("featured")),
    hasDressSizes: Boolean(g("has_dress_sizes")),
    hasShoeSizes: Boolean(g("has_shoe_sizes")),
    sizeSQuantity: toNum(g("size_s_quantity")),
    sizeMQuantity: toNum(g("size_m_quantity")),
    sizeLQuantity: toNum(g("size_l_quantity")),
    sizeXLQuantity: toNum(g("size_xl_quantity")),
    sizeXXLQuantity: toNum(g("size_xxl_quantity")),
    size3XLQuantity: toNum(g("size_3xl_quantity")),
    size4XLQuantity: toNum(g("size_4xl_quantity")),
    size7Quantity: toNum(g("size_7_quantity")),
    size8Quantity: toNum(g("size_8_quantity")),
    size9Quantity: toNum(g("size_9_quantity")),
    size10Quantity: toNum(g("size_10_quantity")),
    size11Quantity: toNum(g("size_11_quantity")),
    size12Quantity: toNum(g("size_12_quantity")),
    size13Quantity: toNum(g("size_13_quantity")),
    brand: (g("brand") as string | null) ?? null,
    createdAt: toDate(g("created_at")),
  };
}

export function mapCartRow(row: QueryResultRow): CartEntity {
  return {
    id: toNum(row.id),
    userId: toNullableNum(row.user_id),
    numberOfProducts: toNum(row.number_of_products),
    totalAmount: toNum(row.total_amount),
    guestId: (row.guest_id as string | null) ?? null,
    items: [],
  };
}

export function mapCartItemWithProductRow(row: QueryResultRow): CartItemWithProduct {
  return {
    id: toNum(row.ci_id),
    cartId: toNum(row.ci_cart_id),
    productId: toNum(row.ci_product_id),
    quantity: toNum(row.ci_quantity),
    size: (row.ci_size as string | null) ?? null,
    price: toNum(row.ci_price),
    product: mapProductRow(row, "p_"),
  };
}

export function mapOrderRow(row: QueryResultRow): OrderEntity {
  return {
    id: toNum(row.id),
    totalPrice: toNum(row.total_price),
    numberOfItems: toNum(row.number_of_items),
    orderStatus: (row.order_status as OrderStatus) || OrderStatus.PENDING,
    userId: toNullableNum(row.users_order),
    shippingDoorNumber: (row.shipping_door_number as string | null) ?? null,
    shippingStreet: (row.shipping_street as string | null) ?? null,
    shippingCity: (row.shipping_city as string | null) ?? null,
    shippingDistrict: (row.shipping_district as string | null) ?? null,
    shippingState: (row.shipping_state as string | null) ?? null,
    shippingPinCode: (row.shipping_pin_code as string | null) ?? null,
    placedAt: toDate(row.placed_at),
    orderItems: [],
  };
}

export function mapOrderItemWithProductRow(row: QueryResultRow): OrderItemWithProduct {
  return {
    id: toNum(row.oi_id),
    productId: toNullableNum(row.oi_product_id),
    orderId: toNum(row.oi_order_items),
    quantity: toNum(row.oi_quantity),
    size: (row.oi_size as string | null) ?? null,
    price: toNum(row.oi_price),
    product: mapProductRow(row, "p_"),
  };
}

export function mapPaymentRow(row: QueryResultRow): PaymentEntity {
  const rawDate = row.created_at;
  let createdAt: string;
  if (rawDate instanceof Date) {
    createdAt = rawDate.toISOString().slice(0, 10);
  } else if (typeof rawDate === "string") {
    createdAt = rawDate.slice(0, 10);
  } else {
    createdAt = new Date().toISOString().slice(0, 10);
  }

  return {
    id: toNum(row.id),
    orderId: toNullableNum(row.order_id),
    paymentMethod: (row.payment_method as PaymentMethod) || PaymentMethod.RAZORPAY,
    paymentStatus: (row.payment_status as PaymentStatus) || PaymentStatus.PENDING,
    price: toNum(row.price),
    razorPayOrderId: (row.razor_pay_order_id as string | null) ?? null,
    razorPayPaymentId: (row.razor_pay_payment_id as string | null) ?? null,
    razorPaySignature: (row.razor_pay_signature as string | null) ?? null,
    createdAt,
  };
}

export function mapMediaRow(row: QueryResultRow): MediaContentEntity {
  return {
    id: toNum(row.id),
    address: String(row.address),
    isbannerimage: Boolean(row.isbannerimage),
    isreviewvideo: Boolean(row.isreviewvideo),
    isexperiencecollection: Boolean(row.isexperiencecollection),
  };
}
