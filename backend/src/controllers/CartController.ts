import { NextFunction, Request, Response } from "express";
import { getGuestIdFromRequest } from "../middleware/authMiddleware";
import { CartService } from "../services/CartService";
import { parsePositiveIntParam } from "./requestHelpers";

export class CartController {
  constructor(private readonly cartService: CartService) {}

  private identity(req: Request) {
    return {
      userName: req.user?.userName,
      guestId: getGuestIdFromRequest(req),
    };
  }

  public addToCart = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const productId = parsePositiveIntParam(req.query.productId, "productId");
      const quantity =
        req.query.quantity !== undefined
          ? parsePositiveIntParam(req.query.quantity, "quantity")
          : 1;
      const size = typeof req.query.size === "string" ? req.query.size : undefined;
      const cart = await this.cartService.addToCart(productId, quantity, size, this.identity(req));
      res.status(200).json(cart);
    } catch (err) {
      next(err);
    }
  };

  public updateQuantity = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cartItemId = parsePositiveIntParam(req.params.cartItemId, "cartItemId");
      const quantity = parsePositiveIntParam(req.query.quantity, "quantity");
      const cart = await this.cartService.updateQuantity(cartItemId, quantity);
      res.status(200).json(cart);
    } catch (err) {
      next(err);
    }
  };

  public removeItem = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cartItemId = parsePositiveIntParam(req.params.cartItemId, "cartItemId");
      const cart = await this.cartService.removeItem(cartItemId);
      res.status(200).json(cart);
    } catch (err) {
      next(err);
    }
  };

  public clearCart = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cart = await this.cartService.clearCart(this.identity(req));
      res.status(200).json(cart);
    } catch (err) {
      next(err);
    }
  };

  public getCart = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cart = await this.cartService.getCart(this.identity(req));
      res.status(200).json(cart);
    } catch (err) {
      next(err);
    }
  };
}
