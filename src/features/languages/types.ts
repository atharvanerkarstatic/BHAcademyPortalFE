export type LanguageItem = {
  languageId: number | string;
  language: string;
  languageCode: string | null;
  nativeName?: string | null;
  translation?: string | null;
  isDefault: boolean;
  isActive: boolean;
};

export type LanguagePageResponse = {
  content: LanguageItem[];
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

export type CreateLanguagePayload = {
  language: string;
  languageCode?: string | null;
  nativeName?: string | null;
  translation?: string | null;
  isDefault: boolean;
  isActive: boolean;
};

export type UpdateLanguagePayload = CreateLanguagePayload;
