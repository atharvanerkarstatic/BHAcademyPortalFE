"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  ApiResponse,
  CreateScheduledReportPayload,
  UpdateScheduledReportPayload,
  ScheduledReportFilterOptions,
  ScheduledReportItem,
  ScheduledReportPageResponse,
} from "./types";

export async function getScheduledReportFilterOptionsAction(params?: {
  modeOfTraining?: string;
  division?: string;
  region?: string;
  trainer?: string;
}) {
  const query = new URLSearchParams();
  if (params?.modeOfTraining) {
    query.set("modeOfTraining", params.modeOfTraining);
  }
  if (params?.division) {
    query.set("division", params.division);
  }
  if (params?.region) {
    query.set("region", params.region);
  }
  if (params?.trainer) {
    query.set("trainer", params.trainer);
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
        courses: [],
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

export async function updateScheduledReportAction(
  id: number | string,
  payload: UpdateScheduledReportPayload
) {
  try {
    const res = await apiFetch<ApiResponse<ScheduledReportItem>>(
      `/v1/scheduled-reports/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    );

    revalidatePath("/report-scheduler");

    return {
      success: true,
      data: res.data,
      message: res.message || "Scheduled report updated successfully",
    };
  } catch (error) {
    console.error(`Failed to update scheduled report ${id}:`, error);
    return {
      success: false,
      error: error instanceof ApiError ? error.message : "Failed to update scheduled report.",
    };
  }
}

export async function deleteScheduledReportAction(id: number | string) {
  try {
    const res = await apiFetch<ApiResponse<void>>(
      `/v1/scheduled-reports/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    );

    revalidatePath("/report-scheduler");

    return {
      success: true,
      message: res?.message || "Scheduled report deleted successfully",
    };
  } catch (error) {
    console.error(`Failed to delete scheduled report ${id}:`, error);
    return {
      success: false,
      error: error instanceof ApiError ? error.message : "Failed to delete scheduled report.",
    };
  }
}
