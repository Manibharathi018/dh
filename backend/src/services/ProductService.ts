import { PageResponse, ProductDTO, ProductFilterDTO } from "../dto";
import {
  CategoryNotFoundException,
  IllegalArgumentException,
  ProductNotFoundException,
} from "../exceptions/AppError";
import { ProductMapper, toPageResponse } from "../mappers";
import { CategoryEntity, ProductEntity } from "../models";
import {
  ICategoryRepository,
  IProductRepository,
  ITransactionRunner,
  PageableQuery,
} from "../repositories/interfaces";
import { ICloudinaryService } from "./CloudinaryService";

export class ProductService {
  constructor(
    private readonly txRunner: ITransactionRunner,
    private readonly productRepository: IProductRepository,
    private readonly categoryRepository: ICategoryRepository,
    private readonly cloudinaryService?: ICloudinaryService
  ) {}

  public async featureProduct(productId: number): Promise<ProductDTO> {
    const product = await this.productRepository.findById(productId);
    if (!product) throw new ProductNotFoundException("Product not found");
    const updated = await this.productRepository.update({ ...product, featured: true });
    return ProductMapper.toProductDTO(updated);
  }

  public async unfeatureProduct(productId: number): Promise<ProductDTO> {
    const product = await this.productRepository.findById(productId);
    if (!product) throw new ProductNotFoundException("Product not found");
    const updated = await this.productRepository.update({ ...product, featured: false });
    return ProductMapper.toProductDTO(updated);
  }

  public async createProduct(dto: ProductDTO): Promise<ProductDTO> {
    if (!dto.categoryName) {
      throw new IllegalArgumentException("Category name is required");
    }
    const category = await this.categoryRepository.findByNameIgnoreCase(dto.categoryName);
    if (!category) {
      throw new CategoryNotFoundException(`Category not found: ${dto.categoryName}`);
    }

    const saved = await this.productRepository.create({
      name: dto.name,
      price: dto.price ?? 0,
      discountPercentage: dto.discountPercentage ?? 0,
      images: dto.images ?? null,
      description: dto.description ?? null,
      quantity: dto.quantity ?? 0,
      isActive: dto.isActive ?? true,
      categoryId: category.id,
      featured: dto.featured ?? false,
      hasDressSizes: dto.hasDressSizes ?? false,
      hasShoeSizes: dto.hasShoeSizes ?? false,
      sizeSQuantity: dto.sizeSQuantity ?? 0,
      sizeMQuantity: dto.sizeMQuantity ?? 0,
      sizeLQuantity: dto.sizeLQuantity ?? 0,
      sizeXLQuantity: dto.sizeXLQuantity ?? 0,
      sizeXXLQuantity: dto.sizeXXLQuantity ?? 0,
      size3XLQuantity: dto.size3XLQuantity ?? 0,
      size4XLQuantity: dto.size4XLQuantity ?? 0,
      size7Quantity: dto.size7Quantity ?? 0,
      size8Quantity: dto.size8Quantity ?? 0,
      size9Quantity: dto.size9Quantity ?? 0,
      size10Quantity: dto.size10Quantity ?? 0,
      size11Quantity: dto.size11Quantity ?? 0,
      size12Quantity: dto.size12Quantity ?? 0,
      size13Quantity: dto.size13Quantity ?? 0,
      brand: dto.brand ?? null,
    });
    return ProductMapper.toProductDTO(saved);
  }

  public async updateProduct(dto: ProductDTO): Promise<ProductDTO> {
    if (dto.id == null) {
      throw new ProductNotFoundException("Product not found");
    }
    const existing = await this.productRepository.findById(dto.id);
    if (!existing) {
      throw new ProductNotFoundException("Product not found");
    }

    let nextCategoryId = existing.categoryId;
    if (dto.categoryName && dto.categoryName !== existing.categoryName) {
      const newCategory = await this.categoryRepository.findByNameIgnoreCase(dto.categoryName);
      if (!newCategory) {
        throw new CategoryNotFoundException(`Category not found: ${dto.categoryName}`);
      }
      nextCategoryId = newCategory.id;
    }

    const updated = await this.productRepository.update({
      ...existing,
      name: dto.name ?? existing.name,
      brand: dto.brand !== undefined ? dto.brand : existing.brand,
      description: dto.description !== undefined ? dto.description : existing.description,
      price: dto.price !== undefined ? dto.price : existing.price,
      discountPercentage:
        dto.discountPercentage !== undefined ? dto.discountPercentage : existing.discountPercentage,
      images: dto.images !== undefined ? dto.images : existing.images,
      isActive: dto.isActive !== undefined ? dto.isActive : existing.isActive,
      featured: dto.featured !== undefined ? dto.featured : existing.featured,
      hasDressSizes: dto.hasDressSizes !== undefined ? dto.hasDressSizes : existing.hasDressSizes,
      hasShoeSizes: dto.hasShoeSizes !== undefined ? dto.hasShoeSizes : existing.hasShoeSizes,
      sizeSQuantity: dto.sizeSQuantity ?? existing.sizeSQuantity,
      sizeMQuantity: dto.sizeMQuantity ?? existing.sizeMQuantity,
      sizeLQuantity: dto.sizeLQuantity ?? existing.sizeLQuantity,
      sizeXLQuantity: dto.sizeXLQuantity ?? existing.sizeXLQuantity,
      sizeXXLQuantity: dto.sizeXXLQuantity ?? existing.sizeXXLQuantity,
      size3XLQuantity: dto.size3XLQuantity ?? existing.size3XLQuantity,
      size4XLQuantity: dto.size4XLQuantity ?? existing.size4XLQuantity,
      size7Quantity: dto.size7Quantity ?? existing.size7Quantity,
      size8Quantity: dto.size8Quantity ?? existing.size8Quantity,
      size9Quantity: dto.size9Quantity ?? existing.size9Quantity,
      size10Quantity: dto.size10Quantity ?? existing.size10Quantity,
      size11Quantity: dto.size11Quantity ?? existing.size11Quantity,
      size12Quantity: dto.size12Quantity ?? existing.size12Quantity,
      size13Quantity: dto.size13Quantity ?? existing.size13Quantity,
      quantity: dto.quantity !== undefined ? dto.quantity : existing.quantity,
      categoryId: nextCategoryId,
    });
    return ProductMapper.toProductDTO(updated);
  }

  public async addProductImages(id: number, files: Buffer[]): Promise<ProductDTO> {
    if (!files || files.length === 0) {
      throw new IllegalArgumentException("At least one image file is required");
    }
    const product = await this.productRepository.findById(id);
    if (!product) {
      throw new ProductNotFoundException("Product not found");
    }
    if (!this.cloudinaryService || !this.cloudinaryService.isConfigured()) {
      throw new Error("Cloudinary credentials are not configured on the server");
    }

    const uploadedUrls = await Promise.all(
      files.map((buf) => this.cloudinaryService!.uploadBuffer(buf, "dhanya/products", "image"))
    );
    const existingUrls = product.images
      ? product.images.split(",").map((s) => s.trim()).filter(Boolean)
      : [];
    const combined = [...existingUrls, ...uploadedUrls].join(",");

    const updated = await this.productRepository.update({
      ...product,
      images: combined,
    });
    return ProductMapper.toProductDTO(updated);
  }

  public async deleteProduct(id: number): Promise<void> {
    const product = await this.productRepository.findById(id);
    if (!product) {
      throw new ProductNotFoundException("Product not found exception");
    }

    try {
      await this.txRunner.withTransaction(async (tx) => {
        await this.productRepository.deleteById(id, tx);
      });
    } catch {
      // Soft delete / deactivate if linked to existing order records
      await this.productRepository.update({
        ...product,
        isActive: false,
        quantity: 0,
      });
    }
  }

  public async getProductById(id: number): Promise<ProductDTO> {
    const product = await this.productRepository.findById(id);
    if (!product) {
      throw new ProductNotFoundException("Product not found Exception");
    }
    return ProductMapper.toProductDTO(product);
  }

  public async getAllProducts(pageable: PageableQuery): Promise<PageResponse<ProductDTO>> {
    const { content, totalElements } = await this.productRepository.findAllPaged(pageable);
    return toPageResponse(
      content.map(ProductMapper.toProductDTO),
      pageable.page,
      pageable.size,
      totalElements,
      Boolean(pageable.sort)
    );
  }

  public async searchProducts(
    query: string,
    pageable: PageableQuery
  ): Promise<PageResponse<ProductDTO>> {
    const { content, totalElements } = await this.productRepository.searchActive(query, pageable);
    return toPageResponse(
      content.map(ProductMapper.toProductDTO),
      pageable.page,
      pageable.size,
      totalElements,
      Boolean(pageable.sort)
    );
  }

  public async getProductsByCategory(
    categoryNameOrSlug: string,
    pageable: PageableQuery
  ): Promise<PageResponse<ProductDTO>> {
    let cat = await this.categoryRepository.findByNameIgnoreCase(categoryNameOrSlug);
    if (!cat) {
      cat = await this.categoryRepository.findBySlug(categoryNameOrSlug.toLowerCase().trim());
    }
    if (!cat) {
      return toPageResponse([], pageable.page, pageable.size, 0);
    }

    const allCategories = await this.categoryRepository.findAll();
    const categoryIds: number[] = [];
    this.collectCategoryIdsRecursive(cat, allCategories, categoryIds);

    const { content, totalElements } = await this.productRepository.findByCategoryIdsAndActive(
      categoryIds,
      true,
      pageable
    );
    return toPageResponse(
      content.map(ProductMapper.toProductDTO),
      pageable.page,
      pageable.size,
      totalElements,
      Boolean(pageable.sort)
    );
  }

  private collectCategoryIdsRecursive(
    root: CategoryEntity,
    allCategories: CategoryEntity[],
    ids: number[]
  ): void {
    ids.push(root.id);
    const children = allCategories.filter((c) => c.parentId === root.id && c.active);
    for (const child of children) {
      this.collectCategoryIdsRecursive(child, allCategories, ids);
    }
  }

  public async increaseStock(productId: number, quantity: number): Promise<ProductDTO> {
    const product = await this.productRepository.findById(productId);
    if (!product) throw new ProductNotFoundException("Product not found ");
    const updated = await this.productRepository.update({
      ...product,
      quantity: product.quantity + quantity,
    });
    return ProductMapper.toProductDTO(updated);
  }

  public async decreaseStock(productId: number, quantity: number): Promise<ProductDTO> {
    const product = await this.productRepository.findById(productId);
    if (!product) throw new ProductNotFoundException("Product not found ");
    const nextQty = product.quantity > quantity ? product.quantity - quantity : 0;
    const updated = await this.productRepository.update({ ...product, quantity: nextQty });
    return ProductMapper.toProductDTO(updated);
  }

  public async activateProduct(productId: number): Promise<ProductDTO> {
    const product = await this.productRepository.findById(productId);
    if (!product) throw new ProductNotFoundException("Product not found ");
    const updated = await this.productRepository.update({ ...product, isActive: true });
    return ProductMapper.toProductDTO(updated);
  }

  public async deactivateProduct(productId: number): Promise<ProductDTO> {
    const product = await this.productRepository.findById(productId);
    if (!product) throw new ProductNotFoundException("Product not found ");
    const updated = await this.productRepository.update({ ...product, isActive: false });
    return ProductMapper.toProductDTO(updated);
  }

  public async getFeaturedProducts(): Promise<ProductDTO[]> {
    const products = await this.productRepository.findFeaturedActive();
    return products.map(ProductMapper.toProductDTO);
  }

  public async getTotalProducts(): Promise<number> {
    return this.productRepository.countAll();
  }

  public async getOutOfStockProducts(): Promise<number> {
    return this.productRepository.countByQuantityLessThanEqual(0);
  }

  public async getLowStockProductsCount(threshold: number): Promise<number> {
    return this.productRepository.countByQuantityLessThanEqual(threshold);
  }

  public async getLowStockProducts(threshold: number): Promise<ProductDTO[]> {
    const products = await this.productRepository.findByQuantityLessThanEqual(threshold);
    return products.map(ProductMapper.toProductDTO);
  }

  public async filterProducts(
    filter: ProductFilterDTO,
    pageable: PageableQuery
  ): Promise<PageResponse<ProductDTO>> {
    const { content, totalElements } = await this.productRepository.filterProducts(filter, pageable);
    return toPageResponse(
      content.map(ProductMapper.toProductDTO),
      pageable.page,
      pageable.size,
      totalElements,
      Boolean(pageable.sort)
    );
  }

  public async getActiveProductsCount(): Promise<number> {
    return this.productRepository.countByIsActive(true);
  }

  public async getInactiveProductsCount(): Promise<number> {
    return this.productRepository.countByIsActive(false);
  }

  public async getFeaturedProductsCount(): Promise<number> {
    return this.productRepository.countByFeaturedTrue();
  }

  public async getProductsInCategory(categoryId: number): Promise<number> {
    return this.productRepository.countByCategoryId(categoryId);
  }

  public async getRecentProducts(pageable: PageableQuery): Promise<PageResponse<ProductDTO>> {
    const { content, totalElements } = await this.productRepository.findActiveRecent(pageable);
    return toPageResponse(
      content.map(ProductMapper.toProductDTO),
      pageable.page,
      pageable.size,
      totalElements,
      true
    );
  }
}
