"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Languages, Loader2 } from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  createFaqAction,
  getFaqByIdAction,
  updateFaqAction,
} from "@/features/faqs/action";
import type {
  CreateFaqPayload,
  FaqTranslationPayload,
  UpdateFaqPayload,
} from "@/features/faqs/types";
import { getAllLanguagesAction } from "@/features/languages/action";
import type { LanguageItem } from "@/features/languages/types";
import {
  sanitizeNonNegativeNumber,
  sanitizeTextInput,
} from "@/lib/validations";

interface FaqFormProps {
  mode: "create" | "edit";
  faqId?: number | string;
}

interface FaqTranslationFields {
  question: string;
  answer: string;
}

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

export function FaqForm({ mode, faqId }: FaqFormProps) {
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [isPending, startTransition] = useTransition();

  const [fetching, setFetching] = useState(mode === "edit");
  const [languagesLoading, setLanguagesLoading] = useState(true);
  const [languagesError, setLanguagesError] = useState<string | null>(null);
  const [languages, setLanguages] = useState<LanguageItem[]>([]);

  const [formKey, setFormKey] = useState(0);
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");

  // Translations mapped strictly by numeric languageId
  const [translations, setTranslations] = useState<
    Record<number, FaqTranslationFields>
  >({});

  const englishLanguage = useMemo(
    () => languages.find(isEnglishLanguage) ?? null,
    [languages]
  );

  const resetForm = () => {
    setDisplayOrder(1);
    setStatus("ACTIVE");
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

      if (mode === "edit" && (faqId === undefined || faqId === "")) {
        if (!mounted) return;
        setLanguagesError("FAQ ID is missing.");
        setLanguagesLoading(false);
        setFetching(false);
        return;
      }

      try {
        const langPromise = getAllLanguagesAction({ isActive: true });
        const faqPromise =
          mode === "edit" && faqId !== undefined
            ? getFaqByIdAction(faqId)
            : Promise.resolve(null);

        const [langRes, faqRes] = await Promise.all([langPromise, faqPromise]);

        if (!mounted) return;

        let sortedLangs: LanguageItem[] = [];
        if (langRes.success && Array.isArray(langRes.data)) {
          sortedLangs = sortLanguagesEnglishFirst(langRes.data);
          setLanguages(sortedLangs);
          if (sortedLangs.length === 0) {
            setLanguagesError(
              "No active languages found. Please configure languages first."
            );
          }
        } else {
          setLanguages([]);
          setLanguagesError(
            langRes.error || "Failed to load active languages."
          );
        }

        if (mode === "edit" && faqRes) {
          if (faqRes.success && faqRes.data) {
            const item = faqRes.data;
            setDisplayOrder(item.displayOrder ?? 1);
            setStatus(item.status === "INACTIVE" ? "INACTIVE" : "ACTIVE");

            // Map translations strictly by numeric languageId (never by index or name)
            const mapped: Record<number, FaqTranslationFields> = {};
            if (Array.isArray(item.translations)) {
              for (const t of item.translations) {
                const langId = Number(t.languageId);
                if (!Number.isFinite(langId) || langId <= 0) continue;
                mapped[langId] = {
                  question: t.question ?? "",
                  answer: t.answer ?? "",
                };
              }
            }

            const engLang = sortedLangs.find(isEnglishLanguage);
            const engLangId = engLang ? Number(engLang.languageId) : NaN;
            if (Number.isFinite(engLangId) && engLangId > 0) {
              mapped[engLangId] = {
                question: item.question ?? mapped[engLangId]?.question ?? "",
                answer: item.answer ?? mapped[engLangId]?.answer ?? "",
              };
            }

            setTranslations(mapped);
          } else {
            toastError(faqRes.error || "Failed to load FAQ details.");
          }
        }
      } catch (err) {
        if (!mounted) return;
        console.error("Failed to initialize FAQ form:", err);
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
  }, [mode, faqId]);

  const handleBack = () => {
    if (mode === "create") {
      resetForm();
    }
    router.back();
  };

  const handleTranslationChange = (
    languageId: number,
    field: keyof FaqTranslationFields,
    value: string
  ) => {
    setTranslations((prev) => ({
      ...prev,
      [languageId]: {
        question: prev[languageId]?.question ?? "",
        answer: prev[languageId]?.answer ?? "",
        [field]: value,
      },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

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

    const engLangId = Number(englishLanguage.languageId);
    const engFields = translations[engLangId];
    const cleanEngQuestion = sanitizeTextInput(engFields?.question || "", 500);
    if (!cleanEngQuestion) {
      toastError("English Question is required.");
      return;
    }

    const cleanEngAnswer = sanitizeTextInput(engFields?.answer || "", 5000);
    if (!cleanEngAnswer) {
      toastError("English Answer is required.");
      return;
    }

    const cleanOrder = sanitizeNonNegativeNumber(displayOrder, 1, 1);

    // Build non-empty optional translations mapped by languageId
    const translationsPayload: FaqTranslationPayload[] = [];
    for (const lang of languages) {
      const langId = Number(lang.languageId);
      if (!Number.isFinite(langId) || langId <= 0) continue;
      if (langId === engLangId) continue;

      const entry = translations[langId];
      const cleanQuestion = sanitizeTextInput(entry?.question || "", 500);
      const cleanAnswer = sanitizeTextInput(entry?.answer || "", 5000);

      if (!cleanQuestion && !cleanAnswer) {
        continue;
      }

      translationsPayload.push({
        languageId: langId,
        ...(cleanQuestion ? { question: cleanQuestion } : {}),
        ...(cleanAnswer ? { answer: cleanAnswer } : {}),
      });
    }

    const payload: CreateFaqPayload = {
      question: cleanEngQuestion,
      answer: cleanEngAnswer,
      displayOrder: cleanOrder,
      status,
      ...(translationsPayload.length > 0
        ? { translations: translationsPayload }
        : {}),
    };

    startTransition(async () => {
      if (mode === "create") {
        const res = await createFaqAction(payload);
        if (res.success) {
          success(res.message || "FAQ created successfully");
          resetForm();
          router.push("/faqs");
        } else {
          toastError(
            res.error || "Failed to create FAQ. Please check all fields."
          );
        }
      } else if (faqId !== undefined) {
        const updatePayload: UpdateFaqPayload = payload;
        const res = await updateFaqAction(faqId, updatePayload);
        if (res.success) {
          success(res.message || "FAQ updated successfully");
          router.push("/faqs");
        } else {
          toastError(
            res.error || "Failed to update FAQ. Please check all fields."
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

  const pageLabel = mode === "create" ? "Add FAQ" : "Edit FAQ";

  return (
    <div className="w-full space-y-4 pb-12">
      <PageHeader
        title="Manage FAQs"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "FAQs List", href: "/faqs" },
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
            <Link href="/faqs">
              <ArrowLeft className="h-4 w-4" />
              Back to FAQs List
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
              {/* Display Order */}
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                <Label
                  htmlFor="faq-order"
                  className="text-xs font-semibold text-slate-700 sm:text-right"
                >
                  Display Order <span className="text-rose-500">*</span>
                </Label>
                <div className="sm:col-span-3">
                  <Input
                    id="faq-order"
                    type="number"
                    min="1"
                    value={displayOrder}
                    onChange={(e) =>
                      setDisplayOrder(
                        sanitizeNonNegativeNumber(e.target.value, 1, 1)
                      )
                    }
                    className="h-9 text-xs w-32 font-mono"
                    required
                  />
                </div>
              </div>

              {/* Status */}
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                <Label
                  htmlFor="faq-status"
                  className="text-xs font-semibold text-slate-700 sm:text-right"
                >
                  Status
                </Label>
                <div className="sm:col-span-3">
                  <select
                    id="faq-status"
                    value={status}
                    onChange={(e) =>
                      setStatus(
                        e.target.value === "INACTIVE" ? "INACTIVE" : "ACTIVE"
                      )
                    }
                    className="h-9 w-40 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Dynamic Multilingual Translations (Table View) */}
            <div className="space-y-4 pt-6 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <Languages className="h-4 w-4 text-blue-600 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    FAQ Translations
                  </h3>
                  <p className="text-xs text-slate-500">
                    English fields at the top are mandatory. Optional
                    translations left empty will not be submitted.
                  </p>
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
                        <th className="py-3 px-4 min-w-[280px]">Question</th>
                        <th className="py-3 px-4 min-w-[360px]">Answer</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {languages.map((lang) => {
                        const langId = Number(lang.languageId);
                        const isEnglish = isEnglishLanguage(lang);
                        const current = translations[langId] ?? {
                          question: "",
                          answer: "",
                        };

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
                                id={`faq-question-${langId}`}
                                aria-label={`${formatLanguageName(lang)} Question`}
                                value={current.question}
                                onChange={(e) =>
                                  handleTranslationChange(
                                    langId,
                                    "question",
                                    e.target.value
                                  )
                                }
                                placeholder={
                                  isEnglish
                                    ? "e.g. How can I reset my password?"
                                    : `Question in ${formatLanguageName(lang)}`
                                }
                                maxLength={500}
                                className="h-9 text-xs bg-white"
                                required={isEnglish}
                              />
                            </td>

                            <td className="py-3 px-4 align-top">
                              <Textarea
                                id={`faq-answer-${langId}`}
                                aria-label={`${formatLanguageName(lang)} Answer`}
                                rows={2}
                                value={current.answer}
                                onChange={(e) =>
                                  handleTranslationChange(
                                    langId,
                                    "answer",
                                    e.target.value
                                  )
                                }
                                placeholder={
                                  isEnglish
                                    ? "Enter clear, helpful answer in English..."
                                    : `Answer in ${formatLanguageName(lang)}`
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
