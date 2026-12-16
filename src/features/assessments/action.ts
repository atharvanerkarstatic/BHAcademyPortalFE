"use server";

import { cookies } from "next/headers";
import { apiFetch, ApiError } from "@/lib/api";
import { config } from "@/config/env";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";
import { getCurrentUser } from "@/lib/auth-server";
import { hasPermission } from "@/lib/auth-jwt";
import type {
  SendAssessmentLinkPayload,
  SendAssessmentLinkResponse,
  AssessmentLinkItem,
  AssessmentLinkPageResponse,
  AssessmentResultItem,
  AssessmentResultPageResponse,
} from "./types";

export async function sendAssessmentLinkAction(
  payload: SendAssessmentLinkPayload
): Promise<SendAssessmentLinkResponse> {
  const user = await getCurrentUser();
  const userPerms = user ? [...user.roles, ...user.permissions] : [];

  if (
    !hasPermission(userPerms, "courses.read") &&
    !hasPermission(userPerms, "courses.create") &&
    !hasPermission(userPerms, "system.all")
  ) {
    return {
      success: false,
      status: 403,
      message: "You do not have permission to send assessment links.",
      data: [],
      error: "Permission denied",
    };
  }

  try {
    const formattedPayload = {
      trainerId: Number(payload.trainerId),
      languageId: Number(payload.languageId),
      courseId: Number(payload.courseId),
      trainingDate: payload.trainingDate,
      mobileNumbers: payload.mobileNumbers,
    };

    const res = await apiFetch<SendAssessmentLinkResponse>(
      "/v1/assessments/send-assessment-link",
      {
        method: "POST",
        body: JSON.stringify(formattedPayload),
      }
    );

    return {
      success: res.success ?? true,
      status: res.status ?? 200,
      message: res.message || "Assessment records created successfully",
      data: res.data || [],
    };
  } catch (err: unknown) {
    console.error("sendAssessmentLinkAction error:", err);
    if (err instanceof ApiError) {
      return {
        success: false,
        status: err.status,
        message: err.message,
        data: [],
        error: err.message,
      };
    }
    return {
      success: false,
      status: 500,
      message: err instanceof Error ? err.message : "Failed to send assessment links",
      data: [],
      error: err instanceof Error ? err.message : "An unexpected error occurred",
    };
  }
}

export async function getAssessmentLinksAction(params: {
  page?: number;
  size?: number;
  search?: string;
}): Promise<{
  success: boolean;
  status: number;
  message?: string;
  data?: AssessmentLinkPageResponse;
  error?: string;
}> {
  const user = await getCurrentUser();
  const userPerms = user ? [...user.roles, ...user.permissions] : [];

  if (
    !hasPermission(userPerms, "courses.read") &&
    !hasPermission(userPerms, "system.all")
  ) {
    return {
      success: false,
      status: 403,
      error: "You do not have permission to view assessment links.",
    };
  }

  try {
    const page = params.page ? Math.max(0, params.page - 1) : 0;
    const size = params.size || 10;
    const search = params.search ? encodeURIComponent(params.search.trim()) : "";

    const query = `?search=${search}&page=${page}&size=${size}`;
    const res = await apiFetch<{
      success: boolean;
      status: number;
      message: string;
      data: AssessmentLinkPageResponse;
    }>(`/v1/assessments/links${query}`, {
      method: "GET",
    });

    return {
      success: res.success ?? true,
      status: res.status ?? 200,
      message: res.message,
      data: res.data,
    };
  } catch (err: unknown) {
    console.error("getAssessmentLinksAction error:", err);
    if (err instanceof ApiError) {
      return {
        success: false,
        status: err.status,
        error: err.message,
      };
    }
    return {
      success: false,
      status: 500,
      error: err instanceof Error ? err.message : "Failed to fetch assessment links",
    };
  }
}

export async function getAssessmentResultsAction(params: {
  page?: number;
  size?: number;
  search?: string;
}): Promise<{
  success: boolean;
  status: number;
  message?: string;
  data?: AssessmentResultPageResponse;
  error?: string;
}> {
  const user = await getCurrentUser();
  const userPerms = user ? [...user.roles, ...user.permissions] : [];

  if (
    !hasPermission(userPerms, "audit.read") &&
    !hasPermission(userPerms, "system.all") &&
    !hasPermission(userPerms, "courses.read")
  ) {
    return {
      success: false,
      status: 403,
      error: "You do not have permission to view assessment results.",
    };
  }

  try {
    const page = params.page ? Math.max(0, params.page - 1) : 0;
    const size = params.size || 10;
    const search = params.search ? encodeURIComponent(params.search.trim()) : "";

    const query = `?page=${page}&size=${size}&search=${search}`;
    const res = await apiFetch<{
      success: boolean;
      status: number;
      message: string;
      data: AssessmentResultPageResponse;
    }>(`/v1/assessments/assessment-result${query}`, {
      method: "GET",
    });

    return {
      success: res.success ?? true,
      status: res.status ?? 200,
      message: res.message,
      data: res.data,
    };
  } catch (err: unknown) {
    console.error("getAssessmentResultsAction error:", err);
    if (err instanceof ApiError) {
      return {
        success: false,
        status: err.status,
        error: err.message,
      };
    }
    return {
      success: false,
      status: 500,
      error: err instanceof Error ? err.message : "Failed to fetch assessment results",
    };
  }
}

export async function toggleAssessmentStatusAction(id: number | string) {
  try {
    const res = await apiFetch<{
      success: boolean;
      status: number;
      message: string;
      data: string;
    }>(`/v1/assessments/${encodeURIComponent(id)}/toggle-status`, {
      method: "PATCH",
    });

    return {
      success: true,
      data: res?.data,
      message: res?.message || "Status updated successfully",
    };
  } catch (error) {
    console.error(`Failed to toggle status for assessment ${id}:`, error);
    return {
      success: false,
      error: error instanceof ApiError ? error.message : "Failed to toggle assessment status.",
    };
  }
}

export async function getAccountAssessmentResultsAction(
  accountId: string,
  params: { page?: number; size?: number } = {}
): Promise<{
  success: boolean;
  data?: AssessmentResultPageResponse;
  error?: string;
}> {
  const page = params.page ?? 0;
  const size = params.size ?? 12;

  try {
    const query = new URLSearchParams({
      page: String(page),
      size: String(size),
    });

    const res = await apiFetch<{
      success: boolean;
      status: number;
      message?: string;
      data: AssessmentResultPageResponse;
    }>(
      `/v1/assessments/${encodeURIComponent(accountId)}/assessment-result?${query.toString()}`
    );

    return {
      success: true,
      data: res.data,
    };
  } catch (error) {
    console.error(`Failed to fetch assessment results for account ${accountId}:`, error);
    return {
      success: false,
      error: error instanceof ApiError ? error.message : "Failed to load assessment results.",
    };
  }
}

export async function exportAssessmentResultsAction(
  from: string,
  to: string,
  completionStatus?: string
): Promise<{
  success: boolean;
  data?: string;
  filename?: string;
  error?: string;
}> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ACCESS_COOKIE)?.value;
    if (!token) {
      return { success: false, error: "Not authenticated." };
    }

    const query = new URLSearchParams({ from, to });
    if (completionStatus === "true" || completionStatus === "false") {
      query.set("completionStatus", completionStatus);
    }
    const res = await fetch(
      `${config.apiBaseUrl}/v1/export/assessment-results?${query.toString()}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      }
    );

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return {
        success: false,
        error: text || `Export failed with status ${res.status}`,
      };
    }

    const csvText = await res.text();
    return {
      success: true,
      data: csvText,
      filename: `assessment_results_${from.slice(0, 10)}_to_${to.slice(0, 10)}.csv`,
    };
  } catch (error) {
    console.error("Failed to export assessment results:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to export assessment results.",
    };
  }
}

