export type OrderStatus = "PENDING" | "CANCELLED" | "ORDERED" | "FAILED" | "DISPATCHED";
export type UserRole = "USER" | "ADMIN";

export interface UserDTO {
  id: number;
  name: string | null;
  userName: string;
  isVerified: boolean;
  phoneNumber: string | null;
  role: UserRole | string;
  token?: string | null;
}

export interface CategoryDTO {
  id?: number;
  name: string;
  slug?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  address?: string | null;
  active: boolean;
  parentId?: number | null;
  parentName?: string | null;
}

export interface ProductDTO {
  id?: number;
  isActive?: boolean;
  name: string;
  categoryName?: string | null;
  price: number;
  images?: string | null;
  discountPercentage: number;
  quantity: number;
  featured?: boolean;
  description?: string | null;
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
  brand?: string | null;
  createdAt?: string | null;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  last: boolean;
  first: boolean;
}

export interface AddressResponseDTO {
  id?: number | null;
  doorNumber?: string | null;
  street?: string | null;
  defaultAddress?: boolean | null;
  city?: string | null;
  district?: string | null;
  state?: string | null;
  pinCode?: string | null;
}

export interface OrderItemDTO {
  product: ProductDTO;
  quantity: number;
  size?: string | null;
  price: number;
}

export interface OrderDTO {
  id: number;
  orderDate: string;
  orderStatus: OrderStatus | string;
  totalPrice: number;
  numberOfItems: number;
  orderItems: OrderItemDTO[];
  user?: UserDTO | null;
  shippingAddress?: AddressResponseDTO | null;
}

export interface PaymentDTO {
  id: number;
  orderId: number | null;
  paymentMethod: string;
  paymentStatus: string;
  price: number;
  amount: number;
  currency: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  createdAt: string;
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

export interface MediaContentDTO {
  id: number;
  address: string;
  isbannerimage: boolean;
  isreviewvideo: boolean;
  isexperiencecollection: boolean;
}

export interface SignedUploadParams {
  signature: string;
  timestamp: number;
  cloudName: string;
  apiKey: string;
  folder: string;
}
