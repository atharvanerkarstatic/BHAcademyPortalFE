"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Languages, Loader2, RefreshCw, X } from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/components/ui/toast";
import { createCategoryAction, updateCategoryAction } from "@/features/categories/action";
import { getAllLanguagesAction } from "@/features/languages/action";
import { uploadMediaAction } from "@/features/accounts/action";
import type {
  CategoryItem,
  CategoryPayloadTranslation,
  CreateCategoryPayload,
} from "@/features/categories/types";
import type { LanguageItem } from "@/features/languages/types";
import {
  sanitizeNonNegativeNumber,
  sanitizeTextInput,
  validateImageFile,
} from "@/lib/validations";

interface CategoryFormProps {
  mode: "create" | "edit";
  initialCategory?: CategoryItem;
}

function isEnglishLanguage(lang: LanguageItem): boolean {
  const code = (lang.languageCode || "").trim().toLowerCase();
  const name = (lang.language || "").trim().toLowerCase();
  return code === "en" || name === "english";
}

function formatLanguageDisplayName(lang: LanguageItem): string {
  const baseName = (lang.language || "").trim();
  const nativeOrTranslation = (lang.translation || lang.nativeName || "").trim();
  if (
    nativeOrTranslation &&
    nativeOrTranslation.toLowerCase() !== baseName.toLowerCase()
  ) {
    return `${baseName} (${nativeOrTranslation})`;
  }
  return baseName || `Language ${lang.languageId}`;
}

function mapCategoryTranslations(item?: CategoryItem): Record<string, string> {
  const map: Record<string, string> = {};
  if (!item) return map;

  if (
    item.languageId !== undefined &&
    item.languageId !== null &&
    typeof item.category === "string" &&
    item.category.trim() !== ""
  ) {
    map[String(item.languageId)] = item.category;
  }

  if (Array.isArray(item.translations)) {
    for (const tr of item.translations) {
      if (
        tr.languageId !== undefined &&
        tr.languageId !== null &&
        typeof tr.category === "string"
      ) {
        map[String(tr.languageId)] = tr.category;
      }
    }
  }

  return map;
}

export function CategoryForm({ mode, initialCategory }: CategoryFormProps) {
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [isPending, startTransition] = useTransition();

  const isEdit = mode === "edit";
  const pageTitle = isEdit ? "Edit Category" : "Add New Category";

  const [languages, setLanguages] = useState<LanguageItem[]>([]);
  const [loadingLanguages, setLoadingLanguages] = useState(true);
  const [languagesError, setLanguagesError] = useState<string | null>(null);

  const [imageUrl, setImageUrl] = useState((initialCategory?.imageUrl || "").trim());
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [displayOrder, setDisplayOrder] = useState<number>(
    typeof initialCategory?.displayOrder === "number" ? initialCategory.displayOrder : 1
  );
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE">(
    initialCategory?.status === "INACTIVE" ? "INACTIVE" : "ACTIVE"
  );
  const [featured, setFeatured] = useState<boolean>(Boolean(initialCategory?.featured));

  // Map translations strictly by String(languageId)
  const [translations, setTranslations] = useState<Record<string, string>>(() =>
    mapCategoryTranslations(initialCategory)
  );

  const loadLanguages = useCallback(async () => {
    setLoadingLanguages(true);
    setLanguagesError(null);
    const res = await getAllLanguagesAction({ isActive: true });
    if (res.success) {
      setLanguages(res.data || []);
    } else {
      const msg = res.error || "Failed to load languages.";
      setLanguagesError(msg);
      toastError(msg);
    }
    setLoadingLanguages(false);
  }, [toastError]);

  useEffect(() => {
    loadLanguages();
  }, [loadLanguages]);

  const englishLanguage = useMemo(
    () => languages.find((l) => isEnglishLanguage(l)) || null,
    [languages]
  );

  // If initialCategory had a root category without languageId, fallback to English or default language once loaded
  useEffect(() => {
    if (
      isEdit &&
      initialCategory &&
      (initialCategory.languageId === undefined || initialCategory.languageId === null) &&
      initialCategory.category &&
      languages.length > 0
    ) {
      const targetLang = englishLanguage || languages.find((l) => l.isDefault) || languages[0];
      if (targetLang) {
        const key = String(targetLang.languageId);
        setTranslations((prev) => (prev[key] ? prev : { ...prev, [key]: initialCategory.category }));
      }
    }
  }, [isEdit, initialCategory, languages, englishLanguage]);

  // Always keep English at the top of the translation section
  const orderedLanguages = useMemo(() => {
    return [...languages].sort((a, b) => {
      const aEn = isEnglishLanguage(a);
      const bEn = isEnglishLanguage(b);
      if (aEn && !bEn) return -1;
      if (!aEn && bEn) return 1;
      if (a.isDefault && !b.isDefault) return -1;
      if (!a.isDefault && b.isDefault) return 1;
      return 0;
    });
  }, [languages]);

  const handleBack = () => {
    router.back();
  };

  const handleImageUpload = async (file: File | null) => {
    if (!file) return;

    const check = validateImageFile(file);
    if (!check.valid) {
      toastError(
        check.error || "Only .png, .jpg, and .jpeg image formats are allowed (Max 5 MB)."
      );
      return;
    }

    setIsUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("path", `category_image_${Date.now()}`);

      const res = await uploadMediaAction(formData);
      if (res.success && res.data) {
        setImageUrl(res.data);
        success("Image uploaded successfully and converted to URL.");
      } else {
        toastError(res.error || "Failed to upload image. Please try again.");
      }
    } catch (err) {
      console.error("Category image upload failed:", err);
      toastError("Failed to upload image file. Please try again.");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleTranslationChange = (languageId: string, value: string) => {
    setTranslations((prev) => ({ ...prev, [languageId]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (isUploadingImage) {
      toastError("Please wait for image upload to complete.");
      return;
    }

    if (englishLanguage) {
      const engVal = sanitizeTextInput(
        translations[String(englishLanguage.languageId)] || "",
        255
      );
      if (!engVal) {
        toastError("English category name is required.");
        return;
      }
    }

    // Build categories payload mapped by languageId, omitting empty values
    const categoriesPayload: CategoryPayloadTranslation[] = [];
    for (const [langIdStr, rawVal] of Object.entries(translations)) {
      const cleaned = sanitizeTextInput(rawVal, 255);
      const numericId = Number(langIdStr);
      if (cleaned && !Number.isNaN(numericId)) {
        categoriesPayload.push({
          languageId: numericId,
          category: cleaned,
        });
      }
    }

    if (categoriesPayload.length === 0) {
      toastError("Please enter a category name in at least one language.");
      return;
    }

    const cleanImageUrl = sanitizeTextInput(imageUrl, 500);

    const payload: CreateCategoryPayload = {
      imageUrl: cleanImageUrl || undefined,
      displayOrder: sanitizeNonNegativeNumber(displayOrder, 0, 0),
      status,
      featured,
      categories: categoriesPayload,
    };

    startTransition(async () => {
      const res =
        isEdit && initialCategory
          ? await updateCategoryAction(String(initialCategory.categoryId), payload)
          : await createCategoryAction(payload);

      if (res.success) {
        success(
          isEdit ? "Category updated successfully" : "Category created successfully"
        );
        router.push("/categories");
      } else {
        toastError(
          res.error ||
            (isEdit
              ? "Failed to update category. Please try again."
              : "Failed to create category. Please check all fields.")
        );
      }
    });
  };

  const fileInputId = isEdit ? "edit-cat-image-file" : "cat-image-file";
  const orderInputId = isEdit ? "edit-cat-order" : "cat-order";
  const statusInputId = isEdit ? "edit-cat-status" : "cat-status";
  const featuredInputId = isEdit ? "edit-cat-featured" : "cat-featured";

  return (
    <div className="w-full space-y-4 pb-12">
      <PageHeader
        title="Manage Categories"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Categories List", href: "/categories" },
          { label: pageTitle },
        ]}
      />

      <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <CardHeader className="border-b px-6 py-4 bg-white flex flex-row items-center justify-between">
          <CardTitle className="text-base font-bold text-slate-900">
            {pageTitle}
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="gap-1.5 text-slate-600 hover:text-slate-900"
          >
            <Link href="/categories">
              <ArrowLeft className="h-4 w-4" />
              Back to Categories List
            </Link>
          </Button>
        </CardHeader>

        <CardContent className="p-6">
          <form
            onSubmit={handleSubmit}
            autoComplete="off"
            className="mx-auto max-w-2xl space-y-4"
          >
            {/* Category Image Upload */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-start gap-4">
              <Label
                htmlFor={fileInputId}
                className="text-xs font-semibold text-slate-700 sm:text-right pt-2"
              >
                Category Image
              </Label>
              <div className="sm:col-span-3 space-y-2">
                <div className="flex items-center gap-3">
                  <Input
                    id={fileInputId}
                    type="file"
                    accept=".jpg,.jpeg,.png"
                    disabled={isUploadingImage || isPending}
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      if (file) handleImageUpload(file);
                    }}
                    className="h-9 text-xs file:bg-slate-100 file:border-0 file:rounded file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                  />
                  {isUploadingImage && (
                    <div className="flex items-center gap-1.5 text-xs text-blue-600 font-medium shrink-0">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Uploading...</span>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  Allowed formats: PNG, JPG, JPEG (Max 5 MB)
                </p>

                {/* Uploaded Image Preview & Remove */}
                {imageUrl && (
                  <div className="flex items-center gap-3 p-2 rounded-lg border border-slate-200 bg-slate-50/70 w-fit">
                    <div className="h-14 w-20 shrink-0 overflow-hidden rounded border border-slate-200 bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imageUrl}
                        alt="Category Preview"
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = "none";
                        }}
                      />
                    </div>
                    <div className="text-[11px] text-slate-600 flex items-center gap-2">
                      <div>
                        <span className="font-semibold text-emerald-600 block">
                          Image uploaded successfully
                        </span>
                        <span className="text-[10px] text-slate-400">Ready to save</span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setImageUrl("")}
                        className="h-7 px-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                        title="Remove image"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Display Order */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label
                htmlFor={orderInputId}
                className="text-xs font-semibold text-slate-700 sm:text-right"
              >
                Display Order <span className="text-rose-500">*</span>
              </Label>
              <div className="sm:col-span-3">
                <Input
                  id={orderInputId}
                  type="number"
                  min="0"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(sanitizeNonNegativeNumber(e.target.value, 0, 0))}
                  className="h-9 text-xs font-mono"
                  required
                />
              </div>
            </div>

            {/* Status */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label
                htmlFor={statusInputId}
                className="text-xs font-semibold text-slate-700 sm:text-right"
              >
                Status <span className="text-rose-500">*</span>
              </Label>
              <div className="sm:col-span-3">
                <select
                  id={statusInputId}
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "ACTIVE" | "INACTIVE")}
                  className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            </div>

            {/* Featured Checkbox */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label
                htmlFor={featuredInputId}
                className="text-xs font-semibold text-slate-700 sm:text-right"
              >
                Featured
              </Label>
              <div className="sm:col-span-3 flex items-center gap-2">
                <Checkbox
                  id={featuredInputId}
                  checked={featured}
                  onCheckedChange={(checked) => setFeatured(Boolean(checked))}
                />
                <Label
                  htmlFor={featuredInputId}
                  className="text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Display as Featured Category
                </Label>
              </div>
            </div>

            {/* Dynamic Category Name & Multilingual Translations Section */}
            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Languages className="h-4 w-4 text-blue-600" />
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                    Category Name &amp; Translations <span className="text-rose-500">*</span>
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">
                  English is required; other translations are optional
                </span>
              </div>

              {loadingLanguages ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                  <span>Loading available languages...</span>
                </div>
              ) : languagesError ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 p-4 text-center">
                  <p className="text-xs text-rose-700">{languagesError}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={loadLanguages}
                    className="h-7 gap-1.5 text-xs border-rose-200 text-rose-700 hover:bg-rose-100"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </Button>
                </div>
              ) : orderedLanguages.length === 0 ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
                  No active languages available. Please add or activate a language in Manage Languages.
                </div>
              ) : (
                <div className="space-y-3">
                  {orderedLanguages.map((lang) => {
                    const langIdKey = String(lang.languageId);
                    const inputId = `category-lang-${langIdKey}`;
                    const displayLabel = formatLanguageDisplayName(lang);
                    const isEnglish = isEnglishLanguage(lang);
                    return (
                      <div
                        key={langIdKey}
                        className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4"
                      >
                        <Label
                          htmlFor={inputId}
                          className="text-xs font-medium text-slate-700 sm:text-right flex items-center sm:justify-end gap-1"
                        >
                          <span>{displayLabel}</span>
                          {isEnglish && <span className="text-rose-500">*</span>}
                        </Label>
                        <div className="sm:col-span-3">
                          <Input
                            id={inputId}
                            placeholder={`Category in ${displayLabel}`}
                            value={translations[langIdKey] || ""}
                            onChange={(e) => handleTranslationChange(langIdKey, e.target.value)}
                            maxLength={255}
                            required={isEnglish}
                            className="h-8 text-xs bg-white"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-center gap-3 pt-6 border-t border-slate-100">
              <Button
                type="submit"
                disabled={isPending || loadingLanguages}
                className="bg-blue-600 hover:bg-blue-700 text-white min-w-24 h-8 text-xs font-semibold uppercase"
              >
                {isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                SAVE
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={isPending}
                className="min-w-24 h-8 text-xs font-medium uppercase border-slate-300"
              >
                BACK
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
