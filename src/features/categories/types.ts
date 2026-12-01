export type CategoryTranslationItem = {
  id?: number | string;
  categoryId?: number | string;
  parentId?: number | string;
  languageId: number | string;
  language?: string;
  languageCode?: string | null;
  category: string;
};

export type CategoryItem = {
  categoryId: string | number;
  category: string;
  languageId?: number | string;
  language?: string;
  languageCode?: string | null;
  imageUrl?: string;
  displayOrder: number;
  status: "ACTIVE" | "INACTIVE" | string;
  featured: boolean;
  courseCount?: number;
  translations?: CategoryTranslationItem[];
  categoryAs?: string;
  categoryBn?: string;
  categoryGu?: string;
  categoryHi?: string;
  categoryKn?: string;
  categoryMl?: string;
  categoryMr?: string;
  categoryOr?: string;
  categoryTa?: string;
  categoryTe?: string;
};

export type CategoryPageResponse = {
  content: CategoryItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  hasNext: boolean;
  hasPrevious: boolean;
};

export type ApiResponse<T> = {
  success: boolean;
  status: number;
  message: string;
  data: T;
  path?: string;
  timestamp?: string;
};

export type CategoryPayloadTranslation = {
  languageId: number;
  category: string;
};

export type CreateCategoryPayload = {
  imageUrl?: string;
  displayOrder: number;
  status: "ACTIVE" | "INACTIVE";
  featured: boolean;
  categories: CategoryPayloadTranslation[];
};

export type UpdateCategoryPayload = CreateCategoryPayload;
