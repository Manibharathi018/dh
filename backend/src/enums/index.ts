export enum Role {
  USER = "USER",
  ADMIN = "ADMIN",
}

export enum OrderStatus {
  PENDING = "PENDING",
  CANCELLED = "CANCELLED",
  ORDERED = "ORDERED",
  FAILED = "FAILED",
  DISPATCHED = "DISPATCHED",
}

export enum PaymentMethod {
  RAZORPAY = "RAZORPAY",
}

export enum PaymentStatus {
  PENDING = "PENDING",
  SUCCESS = "SUCCESS",
  FAILED = "FAILED",
  REFUNDED = "REFUNDED",
}
