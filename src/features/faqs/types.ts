export type FaqTranslationItem = {
  id?: number | string;
  parentId?: number | string;
  languageId: number;
  language?: string | null;
  languageCode?: string | null;
  question?: string | null;
  answer?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type FaqTranslationPayload = {
  languageId: number;
  question?: string;
  answer?: string;
};

export type FaqItem = {
  id: number;
  language: string;
  question: string;
  answer: string;
  displayOrder: number;
  status: "ACTIVE" | "INACTIVE" | string;
  translatedLanguages?: number;
  translations?: FaqTranslationItem[] | null;
  createdAt?: string;
  updatedAt?: string;
  // Legacy multilingual fields (kept optional for backward compatibility)
  questionBn?: string;
  questionHi?: string;
  questionKn?: string;
  questionMl?: string;
  questionOr?: string;
  questionTa?: string;
  questionTe?: string;
  questionAs?: string;
  questionGu?: string;
  questionMr?: string;
  answerBn?: string;
  answerHi?: string;
  answerKn?: string;
  answerMl?: string;
  answerOr?: string;
  answerTa?: string;
  answerTe?: string;
  answerAs?: string;
  answerGu?: string;
  answerMr?: string;
};

export type FaqPageResponse = {
  content: FaqItem[];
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

export type CreateFaqPayload = {
  question: string;
  answer: string;
  displayOrder: number;
  status: "ACTIVE" | "INACTIVE";
  translations?: FaqTranslationPayload[];
};

export type UpdateFaqPayload = CreateFaqPayload;
