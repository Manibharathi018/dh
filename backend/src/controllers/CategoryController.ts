import { NextFunction, Request, Response } from "express";
import { CategoryService } from "../services/CategoryService";
import { parsePageable, parsePositiveIntParam } from "./requestHelpers";

export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  public createCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const created = await this.categoryService.createCategory(req.body);
      res.status(200).json(created);
    } catch (err) {
      next(err);
    }
  };

  public updateCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      const updated = await this.categoryService.updateCategory(id, req.body);
      res.status(200).json(updated);
    } catch (err) {
      next(err);
    }
  };

  public deleteCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      await this.categoryService.deleteCategory(id);
      res.status(200).send();
    } catch (err) {
      next(err);
    }
  };

  public getCategoryById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      const cat = await this.categoryService.getCategoryById(id);
      res.status(200).json(cat);
    } catch (err) {
      next(err);
    }
  };

  public getAllCategories = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const categories = await this.categoryService.getAllCategories();
      res.status(200).json(categories);
    } catch (err) {
      next(err);
    }
  };

  public getAllCategoriesPaged = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pageable = parsePageable(req);
      const page = await this.categoryService.getAllCategoriesPaged(pageable);
      res.status(200).json(page);
    } catch (err) {
      next(err);
    }
  };

  public activateCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      const cat = await this.categoryService.activateCategory(id);
      res.status(200).json(cat);
    } catch (err) {
      next(err);
    }
  };

  public deactivateCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = parsePositiveIntParam(req.params.id, "id");
      const cat = await this.categoryService.deactivateCategory(id);
      res.status(200).json(cat);
    } catch (err) {
      next(err);
    }
  };

  public getActiveCategories = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const categories = await this.categoryService.getActiveCategories();
      res.status(200).json(categories);
    } catch (err) {
      next(err);
    }
  };
}
