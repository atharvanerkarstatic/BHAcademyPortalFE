"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  ApiResponse,
  CreateScheduledReportPayload,
  ScheduledReportFilterOptions,
  ScheduledReportItem,
  ScheduledReportPageResponse,
} from "./types";

export async function getScheduledReportFilterOptionsAction(params?: {
  modeOfTraining?: string;
  division?: string;
}) {
  const query = new URLSearchParams();
  if (params?.modeOfTraining && params.modeOfTraining !== "ALL") {
    query.set("modeOfTraining", params.modeOfTraining);
  }
  if (params?.division && params.division !== "ALL") {
    query.set("division", params.division);
  }

  const qs = query.toString();
  const path = qs ? `/v1/scheduled-reports/filter-options?${qs}` : "/v1/scheduled-reports/filter-options";

  try {
    const res = await apiFetch<ApiResponse<ScheduledReportFilterOptions>>(path);
    return {
      success: true,
      data: res.data,
      message: res.message,
    };
  } catch (error) {
    console.error("Failed to fetch scheduled report filter options:", error);
    return {
      success: false,
      error: error instanceof ApiError ? error.message : "Failed to load filter options.",
      data: {
        modeOfTraining: [],
        divisions: [],
        regions: [],
        trainers: [],
        languages: [],
      } as ScheduledReportFilterOptions,
    };
  }
}

export async function getScheduledReportsAction(params: {
  page?: number;
  size?: number;
} = {}) {
  const page = params.page ?? 1;
  const size = params.size ?? 10;
  const apiPage = Math.max(page - 1, 0);

  const query = new URLSearchParams({
    page: String(apiPage),
    size: String(size),
    sort: "id,desc",
  });

  try {
    const res = await apiFetch<ApiResponse<ScheduledReportPageResponse>>(
      `/v1/scheduled-reports?${query.toString()}`
    );
    return {
      success: true,
      data: res.data,
      message: res.message,
    };
  } catch (error) {
    console.error("Failed to fetch scheduled reports:", error);
    return {
      success: false,
      error: error instanceof ApiError ? error.message : "Failed to load scheduled reports.",
      data: {
        content: [],
        page: 1,
        size,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
        hasNext: false,
        hasPrevious: false,
      } as ScheduledReportPageResponse,
    };
  }
}

export async function createScheduledReportAction(payload: CreateScheduledReportPayload) {
  try {
    const res = await apiFetch<ApiResponse<ScheduledReportItem>>("/v1/scheduled-reports", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    revalidatePath("/report-scheduler");

    return {
      success: true,
      data: res.data,
      message: res.message || "Scheduled report created successfully",
    };
  } catch (error) {
    console.error("Failed to create scheduled report:", error);
    return {
      success: false,
      error: error instanceof ApiError ? error.message : "Failed to schedule report.",
    };
  }
}
