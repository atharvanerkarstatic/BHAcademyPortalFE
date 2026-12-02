export type CourseLanguageItem = {
  languageId: string;
  language: string;
  languageCode: string | null;
  videoCount: number;
  questionCount?: number;
};

export type CourseTranslationItem = {
  id?: number | string;
  courseId?: number | string;
  parentId?: number | string | null;
  languageId: number;
  language?: string | null;
  languageCode?: string | null;
  courseCode?: string | null;
  courseName?: string | null;
  courseDetails?: string | null;
  courseLevel?: string | null;
  duration?: string | null;
  videoCount?: number;
  questionCount?: number;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type CourseTranslationPayload = {
  languageId: number;
  courseName?: string;
  courseDetails?: string;
};

export type CourseItem = {
  id: number;
  languageId?: number | null;
  language?: string | null;
  languageCode?: string | null;
  categoryId: string | number;
  categoryName: string;
  courseCode?: string;
  courseName: string;
  courseDetails?: string;
  courseLevel?: "Basic" | "Beginner" | "Intermediate" | "Advanced" | string | null;
  duration?: string | null;
  imageUrl?: string;
  mode?: string;
  noOfCertifications?: string;
  noOfVideos?: number;
  points?: number;
  status: "ACTIVE" | "INACTIVE" | string;
  createdAt?: string | null;
  updatedAt?: string | null;
  translations?: CourseTranslationItem[] | null;
  languages?: CourseLanguageItem[];
  // Legacy multilingual fields (kept optional for backward compatibility)
  courseNameAs?: string;
  courseNameBn?: string;
  courseNameGu?: string;
  courseNameHi?: string;
  courseNameKn?: string;
  courseNameMl?: string;
  courseNameMr?: string;
  courseNameOr?: string;
  courseNameTa?: string;
  courseNameTe?: string;
  courseDetailsAs?: string;
  courseDetailsBn?: string;
  courseDetailsGu?: string;
  courseDetailsHi?: string;
  courseDetailsKn?: string;
  courseDetailsMl?: string;
  courseDetailsMr?: string;
  courseDetailsOr?: string;
  courseDetailsTa?: string;
  courseDetailsTe?: string;
  courseLevelAs?: string | null;
  courseLevelBn?: string | null;
  courseLevelGu?: string | null;
  courseLevelHi?: string | null;
  courseLevelKn?: string | null;
  courseLevelMl?: string | null;
  courseLevelMr?: string | null;
  courseLevelOr?: string | null;
  courseLevelTa?: string | null;
  courseLevelTe?: string | null;
};

export type CoursePageResponse = {
  content: CourseItem[];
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

export type CreateCoursePayload = {
  categoryId: string | number;
  courseCode: string;
  languageId: number;
  courseName: string;
  points?: number;
  noOfVideos?: number;
  noOfCertifications?: string;
  courseLevel: string;
  duration?: string;
  courseDetails: string;
  imageUrl?: string;
  mode: string;
  courses: CourseTranslationPayload[];
};

export type UpdateCoursePayload = CreateCoursePayload & {
  status?: string;
};
