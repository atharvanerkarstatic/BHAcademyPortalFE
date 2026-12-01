"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Globe, Loader2, X } from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { CategorySelect } from "@/features/courses/components/category-select";
import {
  createCourseAction,
  getCourseByIdAction,
  updateCourseAction,
} from "@/features/courses/action";
import type {
  CourseTranslationPayload,
  CreateCoursePayload,
  UpdateCoursePayload,
} from "@/features/courses/types";
import { getAllLanguagesAction } from "@/features/languages/action";
import type { LanguageItem } from "@/features/languages/types";
import { uploadMediaAction } from "@/features/accounts/action";
import {
  sanitizeNonNegativeNumber,
  sanitizeTextInput,
  validateImageFile,
} from "@/lib/validations";

interface CourseFormProps {
  mode: "create" | "edit";
  courseId?: number | string;
}

interface CourseTranslationFields {
  courseName: string;
  courseLevel: string;
  courseDetails: string;
}

const DEFAULT_COURSE_LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;

function isEnglishLanguage(lang: LanguageItem): boolean {
  const code = lang.languageCode?.trim().toLowerCase() ?? "";
  const name = lang.language?.trim().toLowerCase() ?? "";
  return code === "en" || name === "english";
}

function sortLanguagesEnglishFirst(list: LanguageItem[]): LanguageItem[] {
  const validLanguages = list.filter((lang) => {
    const idNum = Number(lang.languageId);
    return Number.isFinite(idNum) && idNum > 0;
  });

  return [...validLanguages].sort((a, b) => {
    const aIsEn = isEnglishLanguage(a);
    const bIsEn = isEnglishLanguage(b);
    if (aIsEn && !bIsEn) return -1;
    if (!aIsEn && bIsEn) return 1;

    const aName = (a.language || "").trim();
    const bName = (b.language || "").trim();
    const cmp = aName.localeCompare(bName);
    if (cmp !== 0) return cmp;
    return Number(a.languageId) - Number(b.languageId);
  });
}

function formatLanguageName(lang: LanguageItem): string {
  const baseName = (lang.language || "").trim();
  return baseName || `Language #${lang.languageId}`;
}

export function CourseForm({ mode, courseId }: CourseFormProps) {
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [isPending, startTransition] = useTransition();

  const [fetching, setFetching] = useState(mode === "edit");
  const [languagesLoading, setLanguagesLoading] = useState(true);
  const [languagesError, setLanguagesError] = useState<string | null>(null);
  const [languages, setLanguages] = useState<LanguageItem[]>([]);

  const [formKey, setFormKey] = useState(0);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  // Non-translated primary course fields
  const [categoryId, setCategoryId] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [duration, setDuration] = useState("");
  const [courseMode, setCourseMode] = useState("virtual");
  const [points, setPoints] = useState<number | "">(0);
  const [noOfVideos, setNoOfVideos] = useState<number | "">(0);
  const [imageUrl, setImageUrl] = useState("");
  const [originalStatus, setOriginalStatus] = useState<string | undefined>(undefined);
  const [originalNoOfCertifications, setOriginalNoOfCertifications] = useState<
    string | undefined
  >(undefined);

  // Dynamic translations mapped strictly by numeric languageId
  const [translations, setTranslations] = useState<
    Record<number, CourseTranslationFields>
  >({});

  const englishLanguage = useMemo(
    () => languages.find(isEnglishLanguage) ?? null,
    [languages]
  );

  const resetForm = () => {
    setCategoryId("");
    setCourseCode("");
    setDuration("");
    setCourseMode("virtual");
    setPoints(0);
    setNoOfVideos(0);
    setImageUrl("");
    setOriginalStatus(undefined);
    setOriginalNoOfCertifications(undefined);
    setTranslations({});
    setFormKey((prev) => prev + 1);
  };

  useEffect(() => {
    let mounted = true;

    (async () => {
      setLanguagesLoading(true);
      setLanguagesError(null);
      if (mode === "edit") {
        setFetching(true);
      }

      if (mode === "edit" && (courseId === undefined || courseId === "")) {
        if (!mounted) return;
        setLanguagesError("Course ID is missing.");
        setLanguagesLoading(false);
        setFetching(false);
        return;
      }

      try {
        const langPromise = getAllLanguagesAction({ isActive: true });
        const coursePromise =
          mode === "edit" && courseId !== undefined
            ? getCourseByIdAction(courseId)
            : Promise.resolve(null);

        const [langRes, courseRes] = await Promise.all([
          langPromise,
          coursePromise,
        ]);

        if (!mounted) return;

        let sortedLangs: LanguageItem[] = [];
        if (langRes.success && Array.isArray(langRes.data)) {
          sortedLangs = sortLanguagesEnglishFirst(langRes.data);
          setLanguages(sortedLangs);
          if (sortedLangs.length === 0) {
            setLanguagesError("No active languages found. Please configure languages first.");
          }
        } else {
          setLanguages([]);
          setLanguagesError(
            langRes.error || "Failed to load active languages."
          );
        }

        if (mode === "edit" && courseRes) {
          if (courseRes.success && courseRes.data) {
            const item = courseRes.data;
            setCategoryId(
              item.categoryId !== null && item.categoryId !== undefined
                ? String(item.categoryId)
                : ""
            );
            setCourseCode(item.courseCode || "");
            setDuration(item.duration || "");

            const rawMode = (item.mode || "virtual").trim();
            const lowerMode = rawMode.toLowerCase();
            if (lowerMode === "virtual" || lowerMode === "physical") {
              setCourseMode(lowerMode);
            } else {
              setCourseMode(rawMode || "virtual");
            }

            setPoints(typeof item.points === "number" ? item.points : 0);
            setNoOfVideos(
              typeof item.noOfVideos === "number" ? item.noOfVideos : 0
            );
            setImageUrl(item.imageUrl || "");
            setOriginalStatus(item.status || undefined);
            setOriginalNoOfCertifications(
              item.noOfCertifications || undefined
            );

            // Map translations strictly by numeric languageId (never by index or name)
            const mappedTranslations: Record<number, CourseTranslationFields> =
              {};

            if (Array.isArray(item.translations)) {
              for (const t of item.translations) {
                const langId = Number(t.languageId);
                if (!Number.isFinite(langId) || langId <= 0) continue;
                mappedTranslations[langId] = {
                  courseName: t.courseName ?? "",
                  courseLevel: t.courseLevel ?? "",
                  courseDetails: t.courseDetails ?? "",
                };
              }
            }

            const rootLangId = Number(item.languageId);
            if (Number.isFinite(rootLangId) && rootLangId > 0) {
              mappedTranslations[rootLangId] = {
                courseName:
                  item.courseName ??
                  mappedTranslations[rootLangId]?.courseName ??
                  "",
                courseLevel:
                  item.courseLevel ??
                  mappedTranslations[rootLangId]?.courseLevel ??
                  "",
                courseDetails:
                  item.courseDetails ??
                  mappedTranslations[rootLangId]?.courseDetails ??
                  "",
              };
            } else {
              const fallbackEng = sortedLangs.find(isEnglishLanguage);
              const fallbackEngId = fallbackEng
                ? Number(fallbackEng.languageId)
                : NaN;
              if (
                Number.isFinite(fallbackEngId) &&
                fallbackEngId > 0 &&
                !mappedTranslations[fallbackEngId]
              ) {
                mappedTranslations[fallbackEngId] = {
                  courseName: item.courseName ?? "",
                  courseLevel: item.courseLevel ?? "",
                  courseDetails: item.courseDetails ?? "",
                };
              }
            }

            setTranslations(mappedTranslations);
          } else {
            toastError(courseRes.error || "Failed to load course details.");
          }
        }
      } catch (err) {
        if (!mounted) return;
        console.error("Failed to initialize course form:", err);
        setLanguagesError("Failed to load languages. Please try again.");
      } finally {
        if (mounted) {
          setLanguagesLoading(false);
          setFetching(false);
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [mode, courseId]);

  const handleBack = () => {
    if (mode === "create") {
      resetForm();
    }
    router.back();
  };

  const handleTranslationChange = (
    languageId: number,
    field: keyof CourseTranslationFields,
    value: string
  ) => {
    setTranslations((prev) => ({
      ...prev,
      [languageId]: {
        courseName: prev[languageId]?.courseName ?? "",
        courseLevel: prev[languageId]?.courseLevel ?? "",
        courseDetails: prev[languageId]?.courseDetails ?? "",
        [field]: value,
      },
    }));
  };

  const handleImageUpload = async (file: File | null) => {
    if (!file) return;

    const check = validateImageFile(file);
    if (!check.valid) {
      toastError(
        check.error ||
          "Only .png, .jpg, and .jpeg image formats are allowed (Max 5 MB)."
      );
      return;
    }

    setIsUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("path", `course_image_${Date.now()}`);

      const res = await uploadMediaAction(formData);
      if (res.success && res.data) {
        setImageUrl(res.data);
        success("Image uploaded successfully and converted to URL.");
      } else {
        toastError(res.error || "Failed to upload image. Please try again.");
      }
    } catch (err) {
      console.error("Course image upload failed:", err);
      toastError("Failed to upload image file. Please try again.");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (isUploadingImage) {
      toastError("Please wait for image upload to complete.");
      return;
    }

    if (languagesLoading) {
      toastError("Please wait for languages to finish loading.");
      return;
    }

    if (languagesError || !englishLanguage) {
      toastError(
        languagesError ||
          "English language configuration is required before saving."
      );
      return;
    }

    const cleanCategoryId = String(categoryId || "").trim();
    if (!cleanCategoryId) {
      toastError("Please select a Category from the picklist.");
      return;
    }

    const cleanCourseCode = sanitizeTextInput(courseCode, 100);
    if (!cleanCourseCode) {
      toastError("Course Code is required.");
      return;
    }

    const cleanDuration = duration.trim();
    if (!cleanDuration) {
      toastError("Duration is required.");
      return;
    }
    if (!/^\d+(\.\d+)?$/.test(cleanDuration)) {
      toastError(
        "Duration must be a valid decimal number in minutes (e.g. 16.55). No letters or symbols allowed."
      );
      return;
    }

    const engLangId = Number(englishLanguage.languageId);
    const engFields = translations[engLangId];
    const cleanEngName = sanitizeTextInput(engFields?.courseName || "", 255);
    if (!cleanEngName) {
      toastError("English Course Name is required.");
      return;
    }

    const cleanEngLevel = sanitizeTextInput(engFields?.courseLevel || "", 100);
    if (!cleanEngLevel) {
      toastError("English Course Level is required.");
      return;
    }

    const cleanEngDetails = sanitizeTextInput(
      engFields?.courseDetails || "",
      5000
    );
    if (!cleanEngDetails) {
      toastError("English Course Details are required.");
      return;
    }

    // Build courses[] payload dynamically by languageId; omit empty optional translations
    const coursesPayload: CourseTranslationPayload[] = [];
    for (const lang of languages) {
      const langId = Number(lang.languageId);
      if (!Number.isFinite(langId) || langId <= 0) continue;

      const entry = translations[langId];
      const cleanName = sanitizeTextInput(entry?.courseName || "", 255);
      const cleanLevel = sanitizeTextInput(entry?.courseLevel || "", 100);
      const cleanDetails = sanitizeTextInput(entry?.courseDetails || "", 5000);

      if (!cleanName && !cleanLevel && !cleanDetails) {
        continue;
      }

      coursesPayload.push({
        languageId: langId,
        ...(cleanName ? { courseName: cleanName } : {}),
        ...(cleanDetails ? { courseDetails: cleanDetails } : {}),
        ...(cleanLevel ? { courseLevel: cleanLevel } : {}),
      });
    }

    const cleanImageUrl = sanitizeTextInput(imageUrl, 500);
    const cleanMode = String(courseMode ?? "virtual").trim() || "virtual";

    const basePayload: CreateCoursePayload = {
      categoryId: cleanCategoryId,
      courseCode: cleanCourseCode,
      languageId: engLangId,
      courseName: cleanEngName,
      points: sanitizeNonNegativeNumber(points, 0, 0),
      noOfVideos: sanitizeNonNegativeNumber(noOfVideos, 0, 0),
      courseLevel: cleanEngLevel,
      duration: cleanDuration,
      courseDetails: cleanEngDetails,
      imageUrl: cleanImageUrl || undefined,
      mode: cleanMode,
      ...(originalNoOfCertifications
        ? { noOfCertifications: originalNoOfCertifications }
        : {}),
      courses: coursesPayload,
    };

    startTransition(async () => {
      if (mode === "create") {
        const res = await createCourseAction(basePayload);
        if (res.success) {
          success(res.message || "Course created successfully");
          resetForm();
          router.push("/courses");
        } else {
          toastError(
            res.error || "Failed to create course. Please check all fields."
          );
        }
      } else if (courseId !== undefined) {
        const updatePayload: UpdateCoursePayload = {
          ...basePayload,
          ...(originalStatus ? { status: originalStatus } : {}),
        };
        const res = await updateCourseAction(courseId, updatePayload);
        if (res.success) {
          success(res.message || "Course updated successfully");
          router.push("/courses");
        } else {
          toastError(
            res.error || "Failed to update course. Please check all fields."
          );
        }
      }
    });
  };

  if (fetching) {
    return (
      <div className="flex min-h-[350px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const pageLabel = mode === "create" ? "Add New Course" : "Edit Course";
  const isCustomMode =
    courseMode !== "virtual" && courseMode !== "physical" && courseMode !== "";

  return (
    <div className="w-full space-y-4 pb-12">
      <PageHeader
        title="Manage Courses"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Courses List", href: "/courses" },
          { label: pageLabel },
        ]}
      />

      <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <CardHeader className="border-b px-6 py-4 bg-white flex flex-row items-center justify-between">
          <CardTitle className="text-base font-bold text-slate-900">
            {pageLabel}
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="gap-1.5 text-slate-600 hover:text-slate-900"
          >
            <Link href="/courses">
              <ArrowLeft className="h-4 w-4" />
              Back to Courses List
            </Link>
          </Button>
        </CardHeader>

        <CardContent className="p-6">
          <form
            key={formKey}
            onSubmit={handleSubmit}
            autoComplete="off"
            className="w-full space-y-6"
          >
            {/* Primary Details */}
            <div className="mx-auto max-w-2xl space-y-4">
              {/* Category */}
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                <Label
                  htmlFor="course-category"
                  className="text-xs font-semibold text-slate-700 sm:text-right"
                >
                  Category <span className="text-rose-500">*</span>
                </Label>
                <div className="sm:col-span-3">
                  <CategorySelect
                    value={categoryId}
                    onChange={(catId) => setCategoryId(catId)}
                  />
                </div>
              </div>

              {/* Course Code */}
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                <Label
                  htmlFor="course-code"
                  className="text-xs font-semibold text-slate-700 sm:text-right"
                >
                  Course Code <span className="text-rose-500">*</span>
                </Label>
                <div className="sm:col-span-3">
                  <Input
                    id="course-code"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    placeholder="e.g. WDA"
                    maxLength={100}
                    className="h-9 text-xs font-mono uppercase"
                    required
                  />
                </div>
              </div>

              {/* Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-4 items-start gap-4">
                <Label
                  htmlFor="course-duration"
                  className="text-xs font-semibold text-slate-700 sm:text-right pt-2"
                >
                  Duration (Minutes) <span className="text-rose-500">*</span>
                </Label>
                <div className="sm:col-span-3 space-y-1">
                  <Input
                    id="course-duration"
                    value={duration}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "" || /^\d*\.?\d*$/.test(val)) {
                        setDuration(val);
                      }
                    }}
                    type="text"
                    inputMode="decimal"
                    placeholder="e.g. 16.55"
                    maxLength={20}
                    className="h-9 text-xs"
                    required
                  />
                  <p className="text-[11px] text-slate-500">
                    Enter a decimal number only. Value must be in minutes (e.g.{" "}
                    <span className="font-medium text-slate-700">16.55</span>).
                  </p>
                </div>
              </div>

              {/* Mode */}
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                <Label
                  htmlFor="course-mode"
                  className="text-xs font-semibold text-slate-700 sm:text-right"
                >
                  Mode
                </Label>
                <div className="sm:col-span-3">
                  <select
                    id="course-mode"
                    value={courseMode}
                    onChange={(e) => setCourseMode(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    {isCustomMode && (
                      <option value={courseMode}>{courseMode}</option>
                    )}
                    <option value="virtual">Virtual</option>
                    <option value="physical">Physical</option>
                  </select>
                </div>
              </div>

              {/* Points */}
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                <Label
                  htmlFor="course-points"
                  className="text-xs font-semibold text-slate-700 sm:text-right"
                >
                  Points
                </Label>
                <div className="sm:col-span-3">
                  <Input
                    id="course-points"
                    type="number"
                    min="0"
                    value={points}
                    onChange={(e) =>
                      setPoints(
                        e.target.value === ""
                          ? ""
                          : sanitizeNonNegativeNumber(e.target.value, 0, 0)
                      )
                    }
                    placeholder="0"
                    className="h-9 text-xs font-mono"
                  />
                </div>
              </div>

              {/* No. of Videos */}
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                <Label
                  htmlFor="course-videos"
                  className="text-xs font-semibold text-slate-700 sm:text-right"
                >
                  No. of Videos
                </Label>
                <div className="sm:col-span-3">
                  <Input
                    id="course-videos"
                    type="number"
                    min="0"
                    value={noOfVideos}
                    onChange={(e) =>
                      setNoOfVideos(
                        e.target.value === ""
                          ? ""
                          : sanitizeNonNegativeNumber(e.target.value, 0, 0)
                      )
                    }
                    placeholder="0"
                    className="h-9 text-xs font-mono"
                  />
                </div>
              </div>

              {/* Course Image */}
              <div className="grid grid-cols-1 sm:grid-cols-4 items-start gap-4">
                <Label
                  htmlFor="course-image-file"
                  className="text-xs font-semibold text-slate-700 sm:text-right pt-2"
                >
                  Course Image
                </Label>
                <div className="sm:col-span-3 space-y-2">
                  <div className="flex items-center gap-3">
                    <Input
                      id="course-image-file"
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

                  {imageUrl && (
                    <div className="flex items-center gap-3 p-2 rounded-lg border border-slate-200 bg-slate-50/70 w-fit">
                      <div className="h-14 w-20 shrink-0 overflow-hidden rounded border border-slate-200 bg-white">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={imageUrl}
                          alt="Course Preview"
                          className="h-full w-full object-cover"
                          onError={(e) => {
                            (
                              e.currentTarget as HTMLImageElement
                            ).style.display = "none";
                          }}
                        />
                      </div>
                      <div className="text-[11px] text-slate-600 flex items-center gap-2">
                        <div>
                          <span className="font-semibold text-emerald-600 block">
                            Image uploaded successfully
                          </span>
                          <span className="text-[10px] text-slate-400">
                            Ready to save
                          </span>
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
            </div>

            {/* Dynamic Multilingual Translations (Table View) */}
            <div className="space-y-4 pt-6 border-t border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-blue-600 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Course Translations
                    </h3>
                    <p className="text-xs text-slate-500">
                      English fields at the top are mandatory. Optional
                      translations left empty will not be submitted.
                    </p>
                  </div>
                </div>
              </div>

              {languagesLoading ? (
                <div className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50/50 py-8 text-xs text-slate-600">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                  <span>Loading available languages...</span>
                </div>
              ) : languagesError ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  {languagesError}
                </div>
              ) : !englishLanguage ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  English language was not found in active languages. Please
                  ensure English is active in the Languages module.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200 shadow-sm bg-white">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                      <tr>
                        <th className="py-3 px-4 w-[220px] min-w-[200px]">
                          Language
                        </th>
                        <th className="py-3 px-4 min-w-[260px]">
                          Course Name
                        </th>
                        <th className="py-3 px-4 w-[200px] min-w-[180px]">
                          Course Level
                        </th>
                        <th className="py-3 px-4 min-w-[340px]">
                          Course Details
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {languages.map((lang) => {
                        const langId = Number(lang.languageId);
                        const isEnglish = isEnglishLanguage(lang);
                        const current = translations[langId] ?? {
                          courseName: "",
                          courseLevel: "",
                          courseDetails: "",
                        };

                        const currentLevelTrimmed = current.courseLevel.trim();
                        const isCustomLevel =
                          currentLevelTrimmed !== "" &&
                          !DEFAULT_COURSE_LEVELS.includes(
                            currentLevelTrimmed as (typeof DEFAULT_COURSE_LEVELS)[number]
                          );

                        return (
                          <tr
                            key={langId}
                            className={
                              isEnglish
                                ? "bg-blue-50/40 hover:bg-blue-50/60 transition-colors"
                                : "hover:bg-slate-50/60 transition-colors"
                            }
                          >
                            <td className="py-3 px-4 align-top">
                              <div className="pt-1.5 flex flex-col gap-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-semibold text-slate-800 text-xs leading-tight">
                                    {formatLanguageName(lang)}
                                  </span>
                                  {isEnglish && (
                                    <span className="text-rose-500 font-bold">
                                      *
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {lang.languageCode && (
                                    <span className="text-[10px] text-slate-500 font-mono uppercase bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 w-fit">
                                      {lang.languageCode}
                                    </span>
                                  )}
                                  {isEnglish && (
                                    <span className="text-[10px] font-semibold text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded w-fit">
                                      Mandatory
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-4 align-top">
                              <Input
                                id={`course-name-${langId}`}
                                aria-label={`${formatLanguageName(lang)} Course Name`}
                                value={current.courseName}
                                onChange={(e) =>
                                  handleTranslationChange(
                                    langId,
                                    "courseName",
                                    e.target.value
                                  )
                                }
                                placeholder={
                                  isEnglish
                                    ? "e.g. Introduction to Digital Education"
                                    : `Course Name in ${formatLanguageName(lang)}`
                                }
                                maxLength={255}
                                className="h-9 text-xs bg-white"
                                required={isEnglish}
                              />
                            </td>

                            <td className="py-3 px-4 align-top">
                              <select
                                id={`course-level-${langId}`}
                                aria-label={`${formatLanguageName(lang)} Course Level`}
                                value={current.courseLevel}
                                onChange={(e) =>
                                  handleTranslationChange(
                                    langId,
                                    "courseLevel",
                                    e.target.value
                                  )
                                }
                                required={isEnglish}
                                className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                              >
                                <option value="">Select Course Level</option>
                                {isCustomLevel && (
                                  <option value={currentLevelTrimmed}>
                                    {currentLevelTrimmed}
                                  </option>
                                )}
                                {DEFAULT_COURSE_LEVELS.map((lvl) => (
                                  <option key={lvl} value={lvl}>
                                    {lvl}
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td className="py-3 px-4 align-top">
                              <Textarea
                                id={`course-details-${langId}`}
                                aria-label={`${formatLanguageName(lang)} Course Details`}
                                rows={2}
                                value={current.courseDetails}
                                onChange={(e) =>
                                  handleTranslationChange(
                                    langId,
                                    "courseDetails",
                                    e.target.value
                                  )
                                }
                                placeholder={
                                  isEnglish
                                    ? "Course overview & details in English"
                                    : `Course Details in ${formatLanguageName(lang)}`
                                }
                                maxLength={5000}
                                required={isEnglish}
                                className="text-xs bg-white min-h-[48px] resize-y py-2"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-center gap-3 pt-6 border-t border-slate-100">
              <Button
                type="submit"
                disabled={
                  isPending ||
                  isUploadingImage ||
                  languagesLoading ||
                  Boolean(languagesError) ||
                  !englishLanguage
                }
                className="bg-blue-600 hover:bg-blue-700 text-white min-w-24 h-8 text-xs font-semibold uppercase"
              >
                {isPending && (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                )}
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
