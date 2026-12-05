import { OrderStatus, PaymentMethod, PaymentStatus, Role } from "../enums";

export interface UserEntity {
  id: number;
  name: string | null;
  userName: string;
  password: string | null;
  role: Role;
  isVerified: boolean;
  registrationCompleted: boolean;
  phoneNumber: string | null;
  emailVerificationOtp: string | null;
  emailVerificationOtpExpiry: Date | null;
  passwordResetOtp: string | null;
  passwordResetOtpExpiry: Date | null;
}

export interface AddressEntity {
  id: number;
  doorNumber: string | null;
  street: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  pinCode: string | null;
  userId: number | null;
  defaultAddress: boolean;
}

export interface CategoryEntity {
  id: number;
  name: string;
  slug: string | null;
  parentId: number | null;
  parentName?: string | null;
  description: string | null;
  imageUrl: string | null;
  address: string | null;
  active: boolean;
}

export interface ProductEntity {
  id: number;
  name: string;
  price: number;
  discountPercentage: number;
  images: string | null;
  description: string | null;
  quantity: number;
  isActive: boolean;
  categoryId: number | null;
  categoryName?: string | null;
  featured: boolean;
  hasDressSizes: boolean;
  hasShoeSizes: boolean;
  sizeSQuantity: number;
  sizeMQuantity: number;
  sizeLQuantity: number;
  sizeXLQuantity: number;
  sizeXXLQuantity: number;
  size3XLQuantity: number;
  size4XLQuantity: number;
  size7Quantity: number;
  size8Quantity: number;
  size9Quantity: number;
  size10Quantity: number;
  size11Quantity: number;
  size12Quantity: number;
  size13Quantity: number;
  brand: string | null;
  createdAt: Date;
}

export interface CartEntity {
  id: number;
  userId: number | null;
  numberOfProducts: number;
  totalAmount: number;
  guestId: string | null;
  items?: CartItemWithProduct[];
}

export interface CartItemEntity {
  id: number;
  cartId: number;
  productId: number;
  quantity: number;
  size: string | null;
  price: number;
}

export interface CartItemWithProduct extends CartItemEntity {
  product: ProductEntity;
}

export interface OrderEntity {
  id: number;
  totalPrice: number;
  numberOfItems: number;
  orderStatus: OrderStatus;
  userId: number | null;
  shippingDoorNumber: string | null;
  shippingStreet: string | null;
  shippingCity: string | null;
  shippingDistrict: string | null;
  shippingState: string | null;
  shippingPinCode: string | null;
  placedAt: Date;
  user?: UserEntity | null;
  orderItems?: OrderItemWithProduct[];
  payment?: PaymentEntity | null;
}

export interface OrderItemEntity {
  id: number;
  productId: number | null;
  orderId: number;
  quantity: number;
  size: string | null;
  price: number;
}

export interface OrderItemWithProduct extends OrderItemEntity {
  product: ProductEntity;
}

export interface PaymentEntity {
  id: number;
  orderId: number | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  price: number;
  razorPayOrderId: string | null;
  razorPayPaymentId: string | null;
  razorPaySignature: string | null;
  createdAt: string; // YYYY-MM-DD matching java.time.LocalDate
}

export interface MediaContentEntity {
  id: number;
  address: string;
  isbannerimage: boolean;
  isreviewvideo: boolean;
  isexperiencecollection: boolean;
}
