export type ApiResponse<T> = {
  success: boolean;
  status: number;
  message: string;
  data: T;
  timestamp?: string;
};

export type ModeOfTrainingOption = {
  code: string;
  label: string;
};

export type TrainerFilterOption = {
  id: number;
  name: string;
  email: string;
};

export type LanguageFilterOption = {
  id: number;
  language: string;
  languageCode: string;
};

export type CourseFilterOption = {
  id: number;
  name?: string;
  title?: string;
  courseName?: string;
};

export type ScheduledReportFilterOptions = {
  modeOfTraining: ModeOfTrainingOption[];
  divisions: string[];
  regions: string[];
  trainers: TrainerFilterOption[];
  languages: LanguageFilterOption[];
  courses: CourseFilterOption[];
};

export type FilterValueLabel = {
  value: string;
  label: string;
};

export type ScheduledReportFilters = {
  modeOfTraining?: FilterValueLabel;
  division?: FilterValueLabel;
  region?: FilterValueLabel;
  trainer?: FilterValueLabel;
  language?: FilterValueLabel;
  course?: FilterValueLabel;
};

export type ScheduledReportItem = {
  id: number;
  reportName: string;
  period: string;
  frequency: string;
  scheduledById: number;
  scheduledBy: string;
  filters: ScheduledReportFilters;
  lastGeneratedOn: string | null;
  emailIds: string[];
  status: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ScheduledReportPageResponse = {
  content: ScheduledReportItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
  hasNext: boolean;
  hasPrevious: boolean;
};

export type CreateScheduledReportPayload = {
  modeOfTraining: string;
  division: string;
  region: string;
  trainer: string;
  language: string;
  course?: string;
  period: string;
  frequency: string;
  emailIds: string;
};

export type UpdateScheduledReportPayload = CreateScheduledReportPayload & {
  status: boolean;
};
