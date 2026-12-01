"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { getCategoryByIdAction } from "@/features/categories/action";
import { CategoryForm } from "@/features/categories/components/category-form";
import type { CategoryItem } from "@/features/categories/types";

function EditCategoryContent() {
  const params = useParams();
  const id = params?.id as string;

  const { error: toastError } = useToast();
  const [fetching, setFetching] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [categoryItem, setCategoryItem] = useState<CategoryItem | null>(null);

  useEffect(() => {
    if (!id) return;

    let mounted = true;
    (async () => {
      setFetching(true);
      setLoadError(null);
      const res = await getCategoryByIdAction(id);
      if (!mounted) return;

      if (res.success && res.data) {
        setCategoryItem(res.data);
      } else {
        const msg = res.error || "Failed to load category details";
        setLoadError(msg);
        toastError(msg);
      }
      setFetching(false);
    })();

    return () => {
      mounted = false;
    };
  }, [id, toastError]);

  if (fetching) {
    return (
      <div className="flex min-h-[350px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (loadError || !categoryItem) {
    return (
      <div className="w-full space-y-4 pb-12">
        <PageHeader
          title="Manage Categories"
          breadcrumbs={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Categories List", href: "/categories" },
            { label: "Edit Category" },
          ]}
        />
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-rose-700">{loadError || "Category not found."}</p>
          <Button variant="outline" size="sm" asChild className="gap-1.5">
            <Link href="/categories">
              <ArrowLeft className="h-4 w-4" />
              Back to Categories List
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return <CategoryForm mode="edit" initialCategory={categoryItem} />;
}

export default function EditCategoryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[350px] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      }
    >
      <EditCategoryContent />
    </Suspense>
  );
}
