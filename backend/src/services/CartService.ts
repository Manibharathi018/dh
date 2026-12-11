import { DbClient } from "../config/database";
import { CartDTO } from "../dto";
import {
  CartItemNotFoundException,
  IllegalArgumentException,
  ProductNotFoundException,
  UsernameNotFound,
} from "../exceptions/AppError";
import { CartMapper } from "../mappers";
import { CartEntity } from "../models";
import {
  ICartItemsRepository,
  ICartRepository,
  IProductRepository,
  ITransactionRunner,
  IUserRepository,
} from "../repositories/interfaces";
import { resolveAvailableStock } from "./stockHelper";

export interface CartIdentity {
  userName?: string;
  guestId?: string | null;
}

export class CartService {
  constructor(
    private readonly txRunner: ITransactionRunner,
    private readonly userRepository: IUserRepository,
    private readonly cartRepository: ICartRepository,
    private readonly productRepository: IProductRepository,
    private readonly cartItemsRepository: ICartItemsRepository
  ) {}

  private async recalculateTotals(cartId: number, tx: DbClient): Promise<CartEntity> {
    const items = await this.cartItemsRepository.findByCartId(cartId, tx);
    let totalAmount = 0;
    let numberOfProducts = 0;

    for (const item of items) {
      const itemPrice = item.product.price * item.quantity;
      if (item.price !== itemPrice) {
        await this.cartItemsRepository.update(item.id, item.quantity, itemPrice, undefined, tx);
        item.price = itemPrice;
      }
      totalAmount += itemPrice;
      numberOfProducts += item.quantity;
    }

    await this.cartRepository.updateTotals(cartId, numberOfProducts, totalAmount, tx);
    const refreshed = await this.cartRepository.findById(cartId, tx);
    return refreshed!;
  }

  private async findOrCreateCart(
    identity: CartIdentity,
    createIfMissing: boolean,
    tx: DbClient
  ): Promise<CartEntity | null> {
    if (identity.userName) {
      const user = await this.userRepository.findByUserName(identity.userName, tx);
      if (!user) {
        if (createIfMissing) throw new UsernameNotFound("user not found");
        return null;
      }
      let cart = await this.cartRepository.findByUserId(user.id, tx);
      if (!cart && createIfMissing) {
        cart = await this.cartRepository.create(
          { userId: user.id, guestId: null, numberOfProducts: 0, totalAmount: 0 },
          tx
        );
      }
      return cart;
    }

    if (identity.guestId) {
      let cart = await this.cartRepository.findByGuestId(identity.guestId, tx);
      if (!cart && createIfMissing) {
        cart = await this.cartRepository.create(
          { userId: null, guestId: identity.guestId, numberOfProducts: 0, totalAmount: 0 },
          tx
        );
      }
      return cart;
    }

    return null;
  }

  public async addToCart(
    productId: number,
    quantity: number,
    size: string | undefined,
    identity: CartIdentity
  ): Promise<CartDTO> {
    if (!quantity || quantity <= 0) {
      throw new IllegalArgumentException("Quantity must be greater than zero");
    }

    const updatedCart = await this.txRunner.withTransaction(async (tx) => {
      const product = await this.productRepository.findById(productId, tx);
      if (!product) {
        throw new ProductNotFoundException("Product not found");
      }

      const cart = await this.findOrCreateCart(identity, true, tx);
      if (!cart) {
        throw new IllegalArgumentException(
          "User must be authenticated or have a valid guest identifier to add items to cart"
        );
      }

      const hasSizes = Boolean(product.hasDressSizes || product.hasShoeSizes);
      const { normalizedSize, available } = resolveAvailableStock(
        product,
        size,
        (msg) => new IllegalArgumentException(msg)
      );

      const items = cart.items ?? [];
      const existingItem = items.find(
        (item) =>
          item.productId === productId &&
          (hasSizes
            ? (item.size ?? "").toUpperCase().trim() === normalizedSize
            : (item.size ?? null) === normalizedSize)
      );

      const targetQty = (existingItem?.quantity ?? 0) + quantity;
      if (available < targetQty) {
        throw new ProductNotFoundException(
          hasSizes
            ? `Insufficient stock for size ${normalizedSize}`
            : "Insufficient stock for this product"
        );
      }

      const itemPrice = product.price * targetQty;
      if (existingItem) {
        await this.cartItemsRepository.update(
          existingItem.id,
          targetQty,
          itemPrice,
          undefined,
          tx
        );
      } else {
        await this.cartItemsRepository.create(
          {
            cartId: cart.id,
            productId: product.id,
            quantity: targetQty,
            size: normalizedSize,
            price: itemPrice,
          },
          tx
        );
      }

      return this.recalculateTotals(cart.id, tx);
    });

    return CartMapper.toCartDTO(updatedCart);
  }

  public async updateQuantity(cartItemId: number, quantity: number): Promise<CartDTO> {
    if (!quantity || quantity <= 0) {
      throw new IllegalArgumentException("Quantity must be greater than zero");
    }

    const updatedCart = await this.txRunner.withTransaction(async (tx) => {
      const cartItem = await this.cartItemsRepository.findById(cartItemId, tx);
      if (!cartItem) {
        throw new CartItemNotFoundException("Cart item not found");
      }

      const product = cartItem.product;
      const { normalizedSize, available } = resolveAvailableStock(
        product,
        cartItem.size,
        (msg) => new IllegalArgumentException(msg)
      );

      if (available < quantity) {
        throw new IllegalArgumentException(
          normalizedSize
            ? `Insufficient stock for size ${normalizedSize}`
            : "Insufficient stock"
        );
      }

      await this.cartItemsRepository.update(
        cartItem.id,
        quantity,
        product.price * quantity,
        undefined,
        tx
      );
      return this.recalculateTotals(cartItem.cartId, tx);
    });

    return CartMapper.toCartDTO(updatedCart);
  }

  public async removeItem(cartItemId: number): Promise<CartDTO> {
    const updatedCart = await this.txRunner.withTransaction(async (tx) => {
      const cartItem = await this.cartItemsRepository.findById(cartItemId, tx);
      if (!cartItem) {
        throw new CartItemNotFoundException("Cart item not found exception");
      }
      await this.cartItemsRepository.deleteById(cartItemId, tx);
      return this.recalculateTotals(cartItem.cartId, tx);
    });

    return CartMapper.toCartDTO(updatedCart);
  }

  public async clearCart(identity: CartIdentity): Promise<CartDTO> {
    const cart = await this.txRunner.withTransaction(async (tx) => {
      const existing = await this.findOrCreateCart(identity, false, tx);
      if (!existing) return null;
      await this.cartItemsRepository.deleteByCartId(existing.id, tx);
      await this.cartRepository.updateTotals(existing.id, 0, 0, tx);
      return this.cartRepository.findById(existing.id, tx);
    });

    if (!cart) {
      return { cartItems: [], totalAmount: 0, numberOfProducts: 0 };
    }
    return CartMapper.toCartDTO(cart);
  }

  public async getCart(identity: CartIdentity): Promise<CartDTO | null> {
    const cart = await this.txRunner.withTransaction(async (tx) => {
      return this.findOrCreateCart(identity, true, tx);
    });
    if (!cart) return null;
    return CartMapper.toCartDTO(cart);
  }
}
