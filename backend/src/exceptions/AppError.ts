export class AppError extends Error {
  public readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class OrderNotFoundException extends AppError {
  constructor(message = "Order not found") {
    super(404, message);
  }
}

export class PaymentNotFoundException extends AppError {
  constructor(message = "Payment not found") {
    super(404, message);
  }
}

export class ProductNotFoundException extends AppError {
  constructor(message = "Product not found") {
    super(404, message);
  }
}

export class CategoryNotFoundException extends AppError {
  constructor(message = "Category not found") {
    super(404, message);
  }
}

export class CartNotFoundException extends AppError {
  constructor(message = "Cart not found") {
    super(404, message);
  }
}

export class CartItemNotFoundException extends AppError {
  constructor(message = "Cart item not found") {
    super(404, message);
  }
}

export class UsernameNotFound extends AppError {
  constructor(message = "User name not found") {
    super(401, message);
  }
}

export class BadCredentialsException extends AppError {
  constructor(message = "Invalid username or password") {
    super(401, message);
  }
}

export class UserAlreadyRegistered extends AppError {
  constructor(message = "user already registered") {
    super(409, message);
  }
}

export class CategoryAlreadyExistsException extends AppError {
  constructor(message = "Category already present") {
    super(409, message);
  }
}

export class VerificationException extends AppError {
  constructor(message = "Verification failed") {
    super(400, message);
  }
}

export class PasswordMismatchException extends AppError {
  constructor(message = "password mismatch") {
    super(400, message);
  }
}

export class AddressException extends AppError {
  constructor(message = "Address error") {
    super(400, message);
  }
}

export class CategoryDeleteException extends AppError {
  constructor(message = "Cannot delete category") {
    super(400, message);
  }
}

export class IllegalArgumentException extends AppError {
  constructor(message = "Invalid argument") {
    super(400, message);
  }
}

export class AccessDeniedException extends AppError {
  constructor(message = "You do not have permission to access this resource") {
    super(403, message);
  }
}

export class UnauthorizedException extends AppError {
  constructor(message = "User not logged in") {
    super(401, message);
  }
}
