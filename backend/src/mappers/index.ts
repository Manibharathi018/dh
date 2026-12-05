import {
  AddressResponseDTO,
  CartDTO,
  CartItemDTO,
  CategoryDTO,
  OrderDTO,
  OrderItemDTO,
  PageResponse,
  PaymentDTO,
  ProductDTO,
  UserDTO,
} from "../dto";
import {
  AddressEntity,
  CartEntity,
  CartItemWithProduct,
  CategoryEntity,
  OrderEntity,
  OrderItemWithProduct,
  PaymentEntity,
  ProductEntity,
  UserEntity,
} from "../models";

export function toPageResponse<T>(
  content: T[],
  page: number,
  size: number,
  totalElements: number,
  sorted = false
): PageResponse<T> {
  const safeSize = size > 0 ? size : 20;
  const totalPages = totalElements === 0 ? 0 : Math.ceil(totalElements / safeSize);
  const last = totalPages === 0 ? true : page >= totalPages - 1;
  const first = page === 0;
  const sortObj = { empty: !sorted, sorted, unsorted: !sorted };

  return {
    content,
    pageable: {
      pageNumber: page,
      pageSize: safeSize,
      offset: page * safeSize,
      paged: true,
      unpaged: false,
      sort: sortObj,
    },
    totalElements,
    totalPages,
    last,
    first,
    number: page,
    size: safeSize,
    numberOfElements: content.length,
    empty: content.length === 0,
    sort: sortObj,
  };
}

export const AuthenticationMapper = {
  toUserDto(user: UserEntity, token?: string | null): UserDTO {
    return {
      id: user.id,
      name: user.name,
      userName: user.userName,
      isVerified: user.isVerified,
      phoneNumber: user.phoneNumber,
      role: user.role ? String(user.role) : "USER",
      ...(token !== undefined ? { token } : {}),
    };
  },
};

export const AddressMapper = {
  toAddressDTO(address: AddressEntity): AddressResponseDTO {
    return {
      id: address.id,
      doorNumber: address.doorNumber,
      street: address.street,
      defaultAddress: address.defaultAddress,
      city: address.city,
      district: address.district,
      state: address.state,
      pinCode: address.pinCode,
    };
  },
};

export const CategoryMapper = {
  toCategoryDTO(category: CategoryEntity): CategoryDTO {
    const dto: CategoryDTO = {
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      imageUrl: category.imageUrl,
      address: category.address,
      active: category.active,
    };
    if (category.parentId != null) {
      dto.parentId = category.parentId;
      dto.parentName = category.parentName ?? null;
    }
    return dto;
  },
};

export const ProductMapper = {
  toProductDTO(product: ProductEntity): ProductDTO {
    return {
      id: product.id,
      isActive: product.isActive,
      name: product.name,
      categoryName: product.categoryName ?? null,
      price: product.price,
      images: product.images,
      discountPercentage: product.discountPercentage,
      quantity: product.quantity,
      featured: product.featured,
      description: product.description,
      hasDressSizes: product.hasDressSizes,
      hasShoeSizes: product.hasShoeSizes,
      sizeSQuantity: product.sizeSQuantity,
      sizeMQuantity: product.sizeMQuantity,
      sizeLQuantity: product.sizeLQuantity,
      sizeXLQuantity: product.sizeXLQuantity,
      sizeXXLQuantity: product.sizeXXLQuantity,
      size3XLQuantity: product.size3XLQuantity,
      size4XLQuantity: product.size4XLQuantity,
      size7Quantity: product.size7Quantity,
      size8Quantity: product.size8Quantity,
      size9Quantity: product.size9Quantity,
      size10Quantity: product.size10Quantity,
      size11Quantity: product.size11Quantity,
      size12Quantity: product.size12Quantity,
      size13Quantity: product.size13Quantity,
      brand: product.brand,
      createdAt: product.createdAt ? new Date(product.createdAt).toISOString() : null,
    };
  },
};

export const CartMapper = {
  toCartItemDTO(item: CartItemWithProduct): CartItemDTO {
    return {
      id: item.id,
      product: ProductMapper.toProductDTO(item.product),
      quantity: item.quantity,
      size: item.size,
      price: item.price,
    };
  },
  toCartDTO(cart: CartEntity): CartDTO {
    return {
      cartItems: (cart.items ?? []).map(CartMapper.toCartItemDTO),
      numberOfProducts: cart.numberOfProducts,
      totalAmount: cart.totalAmount,
    };
  },
};

export const OrderMapper = {
  toOrderItemDTO(item: OrderItemWithProduct): OrderItemDTO {
    return {
      price: item.price,
      quantity: item.quantity,
      product: ProductMapper.toProductDTO(item.product),
      size: item.size,
    };
  },
  toOrderDTO(order: OrderEntity): OrderDTO {
    const dto: OrderDTO = {
      id: order.id,
      orderDate: order.placedAt ? new Date(order.placedAt).toISOString() : new Date().toISOString(),
      orderStatus: order.orderStatus,
      orderItems: (order.orderItems ?? []).map(OrderMapper.toOrderItemDTO),
      numberOfItems: order.numberOfItems,
      totalPrice: order.totalPrice,
    };
    if (order.user) {
      dto.user = AuthenticationMapper.toUserDto(order.user);
    }
    if (order.shippingStreet != null) {
      dto.shippingAddress = {
        doorNumber: order.shippingDoorNumber,
        street: order.shippingStreet,
        city: order.shippingCity,
        district: order.shippingDistrict,
        state: order.shippingState,
        pinCode: order.shippingPinCode,
      };
    }
    return dto;
  },
};

export const PaymentMapper = {
  toPaymentDTO(payment: PaymentEntity): PaymentDTO {
    return {
      id: payment.id,
      orderId: payment.orderId,
      paymentMethod: payment.paymentMethod,
      paymentStatus: payment.paymentStatus,
      price: payment.price,
      amount: Math.round(payment.price * 100), // Rupees to paise
      currency: "INR",
      razorpayOrderId: payment.razorPayOrderId,
      razorpayPaymentId: payment.razorPayPaymentId,
      createdAt: payment.createdAt,
    };
  },
};
