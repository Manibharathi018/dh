import { CategoryDTO, CategoryRequestDTO, PageResponse } from "../dto";
import {
  CategoryAlreadyExistsException,
  CategoryDeleteException,
  CategoryNotFoundException,
  IllegalArgumentException,
} from "../exceptions/AppError";
import { CategoryMapper, toPageResponse } from "../mappers";
import {
  ICategoryRepository,
  IProductRepository,
  PageableQuery,
} from "../repositories/interfaces";

function buildSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
}

function validateAddressUrl(address: string | null | undefined): void {
  if (address && address.trim() !== "") {
    if (!address.startsWith("http://") && !address.startsWith("https://")) {
      throw new IllegalArgumentException(`Invalid address URL: ${address}`);
    }
  }
}

export class CategoryService {
  constructor(
    private readonly categoryRepository: ICategoryRepository,
    private readonly productRepository: IProductRepository
  ) {}

  public async createCategory(dto: CategoryRequestDTO): Promise<CategoryDTO> {
    if (await this.categoryRepository.existsByNameIgnoreCase(dto.name)) {
      throw new CategoryAlreadyExistsException("Category already present");
    }
    validateAddressUrl(dto.address);

    let parentId: number | null = null;
    if (dto.parentId != null) {
      const parent = await this.categoryRepository.findById(dto.parentId);
      parentId = parent ? parent.id : null;
    }

    const created = await this.categoryRepository.create({
      name: dto.name,
      slug: buildSlug(dto.name),
      active: dto.active ?? true,
      description: dto.description ?? null,
      imageUrl: dto.imageUrl ?? null,
      address: dto.address ?? null,
      parentId,
    });
    return CategoryMapper.toCategoryDTO(created);
  }

  public async updateCategory(id: number, dto: CategoryRequestDTO): Promise<CategoryDTO> {
    const category = await this.categoryRepository.findById(id);
    if (!category) {
      throw new CategoryNotFoundException("Category not found");
    }
    const existingByName = await this.categoryRepository.findByNameIgnoreCase(dto.name);
    if (existingByName && existingByName.id !== id) {
      throw new CategoryAlreadyExistsException("Category already present");
    }
    validateAddressUrl(dto.address);

    let parentId: number | null = null;
    if (dto.parentId != null) {
      const parent = await this.categoryRepository.findById(dto.parentId);
      parentId = parent ? parent.id : null;
    }

    const updated = await this.categoryRepository.update({
      id: category.id,
      name: dto.name,
      slug: buildSlug(dto.name),
      description: dto.description ?? null,
      imageUrl: dto.imageUrl ?? null,
      address: dto.address ?? null,
      active: dto.active ?? category.active,
      parentId,
    });
    return CategoryMapper.toCategoryDTO(updated);
  }

  public async deleteCategory(id: number): Promise<void> {
    const category = await this.categoryRepository.findById(id);
    if (!category) {
      throw new CategoryNotFoundException("Category not found exception");
    }

    const productCount = await this.productRepository.countByCategoryId(id);
    if (productCount > 0) {
      throw new CategoryDeleteException("Category contains products");
    }

    const subs = await this.categoryRepository.findByParentId(id);
    if (subs.length > 0) {
      throw new CategoryDeleteException("Category contains subcategories");
    }

    await this.categoryRepository.deleteById(id);
  }

  public async getCategoryById(id: number): Promise<CategoryDTO> {
    const category = await this.categoryRepository.findById(id);
    if (!category) {
      throw new CategoryNotFoundException("Category not found exception");
    }
    return CategoryMapper.toCategoryDTO(category);
  }

  public async getAllCategories(): Promise<CategoryDTO[]> {
    const categories = await this.categoryRepository.findAll();
    return categories.map(CategoryMapper.toCategoryDTO);
  }

  public async getAllCategoriesPaged(pageable: PageableQuery): Promise<PageResponse<CategoryDTO>> {
    const { content, totalElements } = await this.categoryRepository.findAllPaged(pageable);
    return toPageResponse(
      content.map(CategoryMapper.toCategoryDTO),
      pageable.page,
      pageable.size,
      totalElements,
      Boolean(pageable.sort)
    );
  }

  public async activateCategory(id: number): Promise<CategoryDTO> {
    const category = await this.categoryRepository.findById(id);
    if (!category) {
      throw new CategoryNotFoundException("Category not found exception");
    }
    const updated = await this.categoryRepository.update({ ...category, active: true });
    return CategoryMapper.toCategoryDTO(updated);
  }

  public async deactivateCategory(id: number): Promise<CategoryDTO> {
    const category = await this.categoryRepository.findById(id);
    if (!category) {
      throw new CategoryNotFoundException("Category not found exception");
    }
    const updated = await this.categoryRepository.update({ ...category, active: false });
    return CategoryMapper.toCategoryDTO(updated);
  }

  public async getActiveCategories(): Promise<CategoryDTO[]> {
    const categories = await this.categoryRepository.findByActive(true);
    return categories.map(CategoryMapper.toCategoryDTO);
  }
}
