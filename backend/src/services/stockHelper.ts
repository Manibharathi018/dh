import { ProductEntity } from "../models";
import { IProductRepository } from "../repositories/interfaces";
import { DbClient } from "../config/database";

export const VALID_DRESS_SIZES = ["S", "M", "L", "XL", "XXL", "3XL", "4XL"] as const;
export const VALID_SHOE_SIZES = ["7", "8", "9", "10", "11", "12", "13"] as const;

const DRESS_SIZE_FIELD_MAP: Record<string, keyof ProductEntity> = {
  S: "sizeSQuantity",
  M: "sizeMQuantity",
  L: "sizeLQuantity",
  XL: "sizeXLQuantity",
  XXL: "sizeXXLQuantity",
  "3XL": "size3XLQuantity",
  "4XL": "size4XLQuantity",
};

const SHOE_SIZE_FIELD_MAP: Record<string, keyof ProductEntity> = {
  "7": "size7Quantity",
  "8": "size8Quantity",
  "9": "size9Quantity",
  "10": "size10Quantity",
  "11": "size11Quantity",
  "12": "size12Quantity",
  "13": "size13Quantity",
};

export interface StockCheckResult {
  normalizedSize: string | null;
  available: number;
}

/**
 * Validates size selection (if product uses dress or shoe sizes) and returns
 * the normalized size and currently available stock quantity.
 */
export function resolveAvailableStock(
  product: ProductEntity,
  size: string | null | undefined,
  onError: (message: string) => Error
): StockCheckResult {
  const hasDress = Boolean(product.hasDressSizes);
  const hasShoe = Boolean(product.hasShoeSizes);

  if (!hasDress && !hasShoe) {
    return { normalizedSize: null, available: product.quantity };
  }

  if (!size || !size.trim()) {
    throw onError("Size is required for this product");
  }

  const upperSize = size.toUpperCase().trim();
  if (hasDress) {
    const field = DRESS_SIZE_FIELD_MAP[upperSize];
    if (!field) {
      throw onError(`Invalid clothing size selected: ${size}`);
    }
    return { normalizedSize: upperSize, available: Number(product[field] ?? 0) };
  }

  const field = SHOE_SIZE_FIELD_MAP[upperSize];
  if (!field) {
    throw onError(`Invalid shoe size selected: ${size}`);
  }
  return { normalizedSize: upperSize, available: Number(product[field] ?? 0) };
}

export async function restoreProductStock(
  productRepository: IProductRepository,
  product: ProductEntity,
  size: string | null,
  qty: number,
  tx?: DbClient
): Promise<void> {
  const normalizedSize =
    product.hasDressSizes || product.hasShoeSizes
      ? (size ?? "").toUpperCase().trim()
      : null;
  await productRepository.increaseStock(product.id, qty, normalizedSize, tx);
}
