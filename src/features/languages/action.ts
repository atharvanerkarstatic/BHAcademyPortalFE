"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth-server";
import { hasPermission } from "@/lib/auth-jwt";
import type {
  ApiResponse,
  CreateLanguagePayload,
  UpdateLanguagePayload,
  LanguageItem,
  LanguagePageResponse,
} from "./types";

export type GetLanguagesParams = {
  search?: string;
  page?: number;
  size?: number;
  isActive?: boolean;
};

export async function getAllLanguagesAction(
  options: { isActive?: boolean } = { isActive: true }
) {
  try {
    const allLanguages: LanguageItem[] = [];
    let currentPage = 0;
    let hasNext = true;
    const maxPages = 20;

    while (hasNext && currentPage < maxPages) {
      const query = new URLSearchParams({
        page: String(currentPage),
        size: "50",
      });

      if (typeof options.isActive === "boolean") {
        query.set("isActive", String(options.isActive));
      }

      const res = await apiFetch<ApiResponse<LanguagePageResponse>>(
        `/v1/languages?${query.toString()}`
      );

      const content = res.data?.content || [];
      allLanguages.push(...content);

      hasNext = Boolean(res.data?.hasNext);
      currentPage += 1;
      if (content.length === 0) break;
    }

    return {
      success: true,
      data: allLanguages,
      message: "Languages fetched successfully",
    };
  } catch (error) {
    console.error("Failed to fetch all languages:", error);
    return {
      success: false,
      error: error instanceof ApiError ? error.message : "Failed to load languages.",
      data: [] as LanguageItem[],
    };
  }
}

export async function getLanguagesAction(params: GetLanguagesParams = {}) {
  const user = await getCurrentUser();
  const userPerms = user ? [...user.roles, ...user.permissions] : [];
  if (!hasPermission(userPerms, "languages.read")) {
    return {
      success: false,
      error: "You do not have permission to view languages.",
      data: {
        content: [],
        page: 1,
        size: params.size ?? 10,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
        hasNext: false,
        hasPrevious: false,
      } as LanguagePageResponse,
    };
  }

  const page = params.page ?? 1;
  const size = params.size ?? 10;
  const search = params.search?.trim() ?? "";

  // Spring Pageable is 0-indexed
  const apiPage = Math.max(page - 1, 0);

  const query = new URLSearchParams({
    search,
    page: String(apiPage),
    size: String(size),
  });

  if (typeof params.isActive === "boolean") {
    query.set("isActive", String(params.isActive));
  }

  try {
    const res = await apiFetch<ApiResponse<LanguagePageResponse>>(
      `/v1/languages?${query.toString()}`
    );
    return {
      success: true,
      data: res.data,
      message: res.message,
    };
  } catch (error) {
    console.error("Failed to fetch languages:", error);
    const message =
      error instanceof ApiError ? error.message : "Failed to load languages. Please try again.";
    return {
      success: false,
      error: message,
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
      } as LanguagePageResponse,
    };
  }
}

export async function getLanguageByIdAction(id: string) {
  const user = await getCurrentUser();
  const userPerms = user ? [...user.roles, ...user.permissions] : [];
  if (!hasPermission(userPerms, "languages.read")) {
    return {
      success: false,
      error: "You do not have permission to view language details.",
    };
  }

  try {
    const res = await apiFetch<ApiResponse<LanguageItem>>(`/v1/languages/${encodeURIComponent(id)}`);
    return {
      success: true,
      data: res.data,
      message: res.message,
    };
  } catch (error) {
    // Fallback lookup from paginated list if direct GET by ID is unavailable
    try {
      const listRes = await getAllLanguagesAction({});
      if (listRes.success) {
        const found = listRes.data.find((l) => String(l.languageId) === String(id));
        if (found) {
          return {
            success: true,
            data: found,
          };
        }
      }
    } catch {
      // ignore fallback error
    }

    console.error(`Failed to fetch language ${id}:`, error);
    const message =
      error instanceof ApiError
        ? error.message
        : "Failed to load language details. Please try again.";
    return {
      success: false,
      error: message,
    };
  }
}

export async function createLanguageAction(payload: CreateLanguagePayload) {
  const user = await getCurrentUser();
  const userPerms = user ? [...user.roles, ...user.permissions] : [];
  if (!hasPermission(userPerms, "languages.create")) {
    return {
      success: false,
      error: "You do not have permission to create languages.",
    };
  }

  try {
    const cleanPayload: CreateLanguagePayload = {
      language: payload.language.trim(),
      languageCode: payload.languageCode?.trim() || null,
      translation: payload.translation?.trim() || null,
      isDefault: Boolean(payload.isDefault),
      isActive: Boolean(payload.isActive),
    };

    const res = await apiFetch<ApiResponse<LanguageItem>>("/v1/languages", {
      method: "POST",
      body: JSON.stringify(cleanPayload),
    });

    revalidatePath("/languages");
    revalidatePath("/categories");
    revalidatePath("/categories/new");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: res.data,
      message: res.message || "Language created successfully",
    };
  } catch (error) {
    console.error("Failed to create language:", error);
    const message =
      error instanceof ApiError ? error.message : "Failed to create language. Please try again.";
    return {
      success: false,
      error: message,
    };
  }
}

export async function updateLanguageAction(id: string, payload: UpdateLanguagePayload) {
  const user = await getCurrentUser();
  const userPerms = user ? [...user.roles, ...user.permissions] : [];
  if (!hasPermission(userPerms, "languages.update")) {
    return {
      success: false,
      error: "You do not have permission to update languages.",
    };
  }

  try {
    const cleanPayload: UpdateLanguagePayload = {
      language: payload.language.trim(),
      languageCode: payload.languageCode?.trim() || null,
      translation: payload.translation?.trim() || null,
      isDefault: Boolean(payload.isDefault),
      isActive: Boolean(payload.isActive),
    };

    const res = await apiFetch<ApiResponse<LanguageItem>>(
      `/v1/languages/${encodeURIComponent(id)}`,
      {
        method: "PUT",
        body: JSON.stringify(cleanPayload),
      }
    );

    revalidatePath("/languages");
    revalidatePath("/categories");
    revalidatePath("/categories/new");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: res.data,
      message: res.message || "Language updated successfully",
    };
  } catch (error) {
    console.error(`Failed to update language ${id}:`, error);
    const message =
      error instanceof ApiError ? error.message : "Failed to update language. Please try again.";
    return {
      success: false,
      error: message,
    };
  }
}

export async function deleteLanguageAction(id: string) {
  const user = await getCurrentUser();
  const userPerms = user ? [...user.roles, ...user.permissions] : [];
  if (!hasPermission(userPerms, "languages.delete")) {
    return {
      success: false,
      error: "You do not have permission to delete languages.",
    };
  }

  try {
    const res = await apiFetch<ApiResponse<void>>(`/v1/languages/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });

    revalidatePath("/languages");
    revalidatePath("/categories");
    revalidatePath("/categories/new");
    revalidatePath("/dashboard");

    return {
      success: true,
      message: res?.message || "Language deleted successfully",
    };
  } catch (error) {
    console.error(`Failed to delete language ${id}:`, error);
    const message =
      error instanceof ApiError ? error.message : "Failed to delete language. Please try again.";
    return {
      success: false,
      error: message,
    };
  }
}
