import type { InventoryItem } from './Inventory';

export interface Category {
  id: string;
  name: string;
  code?: string;
  description?: string;
  icon?: string;
  itemCount?: number;
  status?: 'ACTIVE' | 'INACTIVE' | string;
  isActive?: boolean;
}

export interface Variant {
  id?: string;
  productId?: string;
  name: string;
  sku: string;
  barcode?: string;
  price: number;
  costPrice?: number;
  stock?: number;
  status?: string;
  isActive?: boolean;
  isAvailable?: boolean;
  isOutOfStock?: boolean;
  availableStock?: number;
  missingIngredients?: string[];
  recipes?: RecipeItem[];
  packagings?: PackagingLink[];
}

/** A packaging used by a product or variant. Older payloads name the id materialId. */
export interface PackagingLink {
  packagingId?: string;
  materialId?: string;
}

export interface RecipeItem {
  id?: string;
  inventoryItemId?: string;
  materialId?: string;
  materialName?: string;
  quantity: number;
  unit: string;
  cost?: number;
  inventoryItem?: InventoryItem;
}

export interface Product {
  id: string;
  tenantId: string;
  categoryId: string;
  categoryName?: string;
  name: string;
  sku: string;
  barcode?: string;
  price: number;
  costPrice?: number;
  minPrice?: number;
  maxPrice?: number;
  totalCogs?: number;
  profitMarginPercentage?: number;
  image?: string;
  imageUrl?: string;
  description?: string;
  status?: 'ACTIVE' | 'INACTIVE' | string;
  isActive?: boolean;
  isAvailable?: boolean;
  isOutOfStock?: boolean;
  isOutletActive?: boolean;
  availableStock?: number;
  missingIngredients?: string[];
  variants?: Variant[];
  recipes?: RecipeItem[];
  packagings?: PackagingLink[];
}

export interface OutletProductAvailability {
  outletId: string;
  outletName: string;
  outletCode: string;
  isActive: boolean;
}
