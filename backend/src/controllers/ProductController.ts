import { NextFunction, Request, Response } from "express";
import { ProductService } from "../services/ProductService";
import {
  parsePageable,
  parsePositiveIntParam,
  parseRequiredStringQuery,
} from "./requestHelpers";

export class ProductController {
  constructor(private readonly productService: ProductService) {}

  public getAllProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pageable = parsePageable(req);
      res.status(200).json(await this.productService.getAllProducts(pageable));
    } catch (err) {
      next(err);
    }
  };

  public getProductById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      res.status(200).json(await this.productService.getProductById(id));
    } catch (err) {
      next(err);
    }
  };

  public searchProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = String(req.query.query ?? "");
      const pageable = parsePageable(req);
      res.status(200).json(await this.productService.searchProducts(query, pageable));
    } catch (err) {
      next(err);
    }
  };

  public getProductsByCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const category = String(req.params.category ?? "");
      const pageable = parsePageable(req);
      res.status(200).json(await this.productService.getProductsByCategory(category, pageable));
    } catch (err) {
      next(err);
    }
  };

  public getFeaturedProducts = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.productService.getFeaturedProducts());
    } catch (err) {
      next(err);
    }
  };

  public getRecentProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pageable = parsePageable(req);
      res.status(200).json(await this.productService.getRecentProducts(pageable));
    } catch (err) {
      next(err);
    }
  };

  public filterProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pageable = parsePageable(req);
      res.status(200).json(await this.productService.filterProducts(req.body || {}, pageable));
    } catch (err) {
      next(err);
    }
  };

  public createProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.productService.createProduct(req.body));
    } catch (err) {
      next(err);
    }
  };

  public updateProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.productService.updateProduct(req.body));
    } catch (err) {
      next(err);
    }
  };

  public addProductImages = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      const files = Array.isArray(req.files) ? req.files.map((f) => f.buffer) : [];
      res.status(200).json(await this.productService.addProductImages(id, files));
    } catch (err) {
      next(err);
    }
  };

  public deleteProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      await this.productService.deleteProduct(id);
      res.status(200).send();
    } catch (err) {
      next(err);
    }
  };

  public featureProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      res.status(200).json(await this.productService.featureProduct(id));
    } catch (err) {
      next(err);
    }
  };

  public unfeatureProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      res.status(200).json(await this.productService.unfeatureProduct(id));
    } catch (err) {
      next(err);
    }
  };

  public increaseStock = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      const quantity = parsePositiveIntParam(req.query.quantity, "quantity");
      res.status(200).json(await this.productService.increaseStock(id, quantity));
    } catch (err) {
      next(err);
    }
  };

  public decreaseStock = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      const quantity = parsePositiveIntParam(req.query.quantity, "quantity");
      res.status(200).json(await this.productService.decreaseStock(id, quantity));
    } catch (err) {
      next(err);
    }
  };

  public activateProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      res.status(200).json(await this.productService.activateProduct(id));
    } catch (err) {
      next(err);
    }
  };

  public deactivateProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      res.status(200).json(await this.productService.deactivateProduct(id));
    } catch (err) {
      next(err);
    }
  };

  public getTotalProducts = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.productService.getTotalProducts());
    } catch (err) {
      next(err);
    }
  };

  public getOutOfStockProducts = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.productService.getOutOfStockProducts());
    } catch (err) {
      next(err);
    }
  };

  public getLowStockProductsCount = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const threshold = Number(parseRequiredStringQuery(String(req.query.threshold ?? ""), "threshold"));
      res.status(200).json(await this.productService.getLowStockProductsCount(threshold));
    } catch (err) {
      next(err);
    }
  };

  public getLowStockProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const threshold = Number(parseRequiredStringQuery(String(req.query.threshold ?? ""), "threshold"));
      res.status(200).json(await this.productService.getLowStockProducts(threshold));
    } catch (err) {
      next(err);
    }
  };

  public getActiveProductsCount = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.productService.getActiveProductsCount());
    } catch (err) {
      next(err);
    }
  };

  public getInactiveProductsCount = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.productService.getInactiveProductsCount());
    } catch (err) {
      next(err);
    }
  };

  public getFeaturedProductsCount = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.status(200).json(await this.productService.getFeaturedProductsCount());
    } catch (err) {
      next(err);
    }
  };

  public getProductsInCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const categoryId = parsePositiveIntParam(req.params.categoryId, "categoryId");
      res.status(200).json(await this.productService.getProductsInCategory(categoryId));
    } catch (err) {
      next(err);
    }
  };
}
