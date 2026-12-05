import { z } from "zod";
import { OrderStatus, PaymentMethod, PaymentStatus } from "../enums";

// ============================================================================
// Response & Request DTO Interfaces (1:1 match with Spring Boot DTOs)
// ============================================================================

export interface ErrorResponse {
  status: number;
  message: string;
  timestamp: string;
}

export interface PageResponse<T> {
  content: T[];
  pageable: {
    pageNumber: number;
    pageSize: number;
    offset: number;
    paged: boolean;
    unpaged: boolean;
    sort: {
      empty: boolean;
      sorted: boolean;
      unsorted: boolean;
    };
  };
  totalElements: number;
  totalPages: number;
  last: boolean;
  first: boolean;
  number: number;
  size: number;
  numberOfElements: number;
  empty: boolean;
  sort: {
    empty: boolean;
    sorted: boolean;
    unsorted: boolean;
  };
}

export interface UserDTO {
  id: number;
  name: string | null;
  userName: string;
  isVerified: boolean;
  phoneNumber: string | null;
  role: string;
  token?: string | null;
}

export interface SignUpRequestDTO {
  name: string;
  userName: string;
  password: string;
  phoneNumber?: string;
  doorNumber?: string;
  street?: string;
  city?: string;
  district?: string;
  state?: string;
  pinCode?: string;
  verifyOtp?: string;
}

export interface LoginRequestDTO {
  userNameOrPhoneNumber: string;
  password: string;
}

export interface VerifyEmailDTO {
  userName: string;
  otp: string;
}

export interface ForgotPasswordDTO {
  newPassword: string;
  confirmPassword: string;
  otp: string;
}

export interface AddressRequestDTO {
  doorNumber?: string | null;
  street?: string | null;
  defaultAddress?: boolean | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  pinCode?: string | null;
}

export interface AddressResponseDTO {
  id?: number | null;
  doorNumber: string | null;
  street: string | null;
  defaultAddress?: boolean | null;
  city: string | null;
  district: string | null;
  state: string | null;
  pinCode: string | null;
}

export interface CategoryDTO {
  id: number;
  name: string;
  slug: string | null;
  description: string | null;
  imageUrl: string | null;
  address: string | null;
  active: boolean;
  parentId?: number | null;
  parentName?: string | null;
}

export interface CategoryRequestDTO {
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  address?: string | null;
  active?: boolean | null;
  parentId?: number | null;
}

export interface ProductDTO {
  id?: number;
  name: string;
  price?: number;
  discountPercentage?: number;
  description?: string | null;
  images?: string | null;
  quantity?: number;
  featured?: boolean;
  categoryName?: string | null;
  hasDressSizes?: boolean;
  hasShoeSizes?: boolean;
  sizeSQuantity?: number;
  sizeMQuantity?: number;
  sizeLQuantity?: number;
  sizeXLQuantity?: number;
  sizeXXLQuantity?: number;
  size3XLQuantity?: number;
  size4XLQuantity?: number;
  size7Quantity?: number;
  size8Quantity?: number;
  size9Quantity?: number;
  size10Quantity?: number;
  size11Quantity?: number;
  size12Quantity?: number;
  size13Quantity?: number;
  isActive?: boolean;
  brand?: string | null;
  createdAt?: string | null;
}

export interface ProductFilterDTO {
  keyword?: string | null;
  category?: string | null;
  brand?: string | null;
  minPrice?: number | null;
  maxPrice?: number | null;
  inStock?: boolean | null;
  featured?: boolean | null;
  active?: boolean | null;
  minRating?: number | null;
}

export interface CartItemDTO {
  id: number;
  product: ProductDTO;
  quantity: number;
  size: string | null;
  price: number;
}

export interface CartDTO {
  cartItems: CartItemDTO[];
  numberOfProducts: number;
  totalAmount: number;
}

export interface OrderItemDTO {
  product: ProductDTO;
  quantity: number;
  size: string | null;
  price: number;
}

export interface OrderDTO {
  id: number;
  orderDate: string;
  orderItems: OrderItemDTO[];
  totalPrice: number;
  numberOfItems: number;
  orderStatus: OrderStatus;
  user?: UserDTO | null;
  shippingAddress?: AddressResponseDTO | null;
}

export interface PaymentDTO {
  id: number;
  orderId: number | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  price: number;
  amount: number;
  currency: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  createdAt: string;
}

export interface PaymentVerificationRequest {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface PaymentVerificationResponse {
  success: boolean;
  message: string;
  payment?: PaymentDTO | null;
}

export interface DashboardTotalsDTO {
  totalProducts: number;
  totalOrders: number;
  pendingOrders: number;
  confirmedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
}

// ============================================================================
// Zod Validation Schemas
// ============================================================================

export const signUpSchema = z.object({
  name: z.string().min(1, "Name is required"),
  userName: z.string().email("Valid email address is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  phoneNumber: z.string().optional(),
  doorNumber: z.string().optional(),
  street: z.string().optional(),
  city: z.string().optional(),
  district: z.string().optional(),
  state: z.string().optional(),
  pinCode: z.string().optional(),
  verifyOtp: z.string().optional(),
});

export const loginSchema = z.object({
  userNameOrPhoneNumber: z.string().min(1, "Username or phone number is required"),
  password: z.string().min(1, "Password is required"),
});

export const verifyEmailSchema = z.object({
  userName: z.string().email("Valid email address is required"),
  otp: z.string().min(1, "OTP is required"),
});

export const forgotPasswordSchema = z.object({
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
  confirmPassword: z.string().min(6, "Confirm password is required"),
  otp: z.string().min(1, "OTP is required"),
});

export const mediaPayloadSchema = z.object({
  address: z.string().min(1, "Media address URL is required"),
});

export const paymentVerificationSchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});
