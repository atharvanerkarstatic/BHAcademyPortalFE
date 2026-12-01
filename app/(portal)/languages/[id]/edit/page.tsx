"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { getLanguageByIdAction } from "@/features/languages/action";
import { LanguageForm } from "@/features/languages/components/language-form";
import type { LanguageItem } from "@/features/languages/types";

export default function EditLanguagePage() {
  const params = useParams();
  const languageId = params.id as string;

  const { error: toastError } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [languageItem, setLanguageItem] = useState<LanguageItem | null>(null);

  useEffect(() => {
    let mounted = true;
    async function fetchDetail() {
      if (!languageId) return;
      setIsLoading(true);
      setLoadError(null);
      const res = await getLanguageByIdAction(languageId);
      if (!mounted) return;
      setIsLoading(false);
      if (res.success && res.data) {
        setLanguageItem(res.data);
      } else {
        const msg = res.error || "Failed to load language details.";
        setLoadError(msg);
        toastError(msg);
      }
    }
    fetchDetail();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [languageId]);

  if (isLoading) {
    return (
      <div className="flex min-h-[350px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (loadError || !languageItem) {
    return (
      <div className="w-full space-y-4 pb-12">
        <PageHeader
          title="Manage Languages"
          breadcrumbs={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Languages", href: "/languages" },
            { label: "Edit Language" },
          ]}
        />
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-rose-700">{loadError || "Language not found."}</p>
          <Button variant="outline" size="sm" asChild className="gap-1.5">
            <Link href="/languages">
              <ArrowLeft className="h-4 w-4" />
              Back to Languages List
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return <LanguageForm mode="edit" initialData={languageItem} />;
}
