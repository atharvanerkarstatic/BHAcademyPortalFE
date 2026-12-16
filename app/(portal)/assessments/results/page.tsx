"use client";

import { useEffect, useState, useTransition, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RefreshCw, Search, CheckCircle2, XCircle, BarChart3, Download, Loader2 } from "lucide-react";

import { DataTable, type Column } from "@/components/common/data-table";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth-context";
import {
  getAssessmentResultsAction,
  exportAssessmentResultsAction,
} from "@/features/assessments/action";
import type { AssessmentResultItem } from "@/features/assessments/types";

export default function AssessmentResultsPage() {
  const { can } = useAuth();
  const { success, error: toastError } = useToast();
  const pathname = usePathname();

  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [page, setPage] = useState(1);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFrom, setExportFrom] = useState("");
  const [exportTo, setExportTo] = useState("");
  const [exportCompletionStatus, setExportCompletionStatus] = useState<"" | "true" | "false">("");
  const [isExporting, setIsExporting] = useState(false);
  const pageSize = 10;

  const [pageData, setPageData] = useState<{
    content: AssessmentResultItem[];
    totalElements: number;
    totalPages: number;
  }>({
    content: [],
    totalElements: 0,
    totalPages: 0,
  });

  const [isPending, startTransition] = useTransition();

  const canRead = can("assessments.read");

  const loadAssessmentResults = (
    targetPage = page,
    searchTerm = activeSearch,
    showSuccessToast = false
  ) => {
    if (!canRead) return;
    startTransition(async () => {
      const res = await getAssessmentResultsAction({
        page: targetPage,
        size: pageSize,
        search: searchTerm,
      });

      if (res.success && res.data) {
        setPageData({
          content: res.data.content || [],
          totalElements: res.data.totalElements || 0,
          totalPages: res.data.totalPages || 0,
        });
        if (showSuccessToast) {
          success("Assessment results refreshed successfully");
        }
      } else {
        toastError(res.error || "Failed to load assessment results");
      }
    });
  };

  // Reset search filter whenever navigating away or returning to this route
  useEffect(() => {
    return () => {
      setSearchInput("");
      setActiveSearch("");
      setPage(1);
    };
  }, [pathname]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setActiveSearch(searchInput.trim());
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    loadAssessmentResults(page, activeSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, activeSearch]);

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setActiveSearch(searchInput.trim());
  };

  const handleSearchClear = () => {
    setSearchInput("");
    setPage(1);
    setActiveSearch("");
  };

  const columns: Column<AssessmentResultItem>[] = useMemo(() => {
    const cols: Column<AssessmentResultItem>[] = [
      {
        header: "ID",
        cell: (r) => (
          <span className="font-mono text-xs font-semibold text-slate-700">
            {r.id}
          </span>
        ),
        className: "w-16 text-center",
      },
      {
        header: "Participant",
        cell: (r) => (
          <span className="font-medium text-slate-900 leading-snug">
            {r.user || "—"}
          </span>
        ),
      },
      {
        header: "Course",
        cell: (r) => (
          <span className="text-slate-800 font-medium">{r.course || "—"}</span>
        ),
      },
      {
        header: "Language",
        cell: (r) => (
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 border border-slate-200">
            {r.language || "—"}
          </span>
        ),
      },
      {
        header: "Mode",
        cell: (r) => (
          <span className="text-xs text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200 capitalize">
            {r.modeOfTraining || "—"}
          </span>
        ),
      },
      {
        header: "Trainer",
        cell: (r) => (
          <span className="text-xs text-slate-700">{r.trainer || "—"}</span>
        ),
      },
      {
        header: "Marks Obtained",
        cell: (r) => {
          const hasMarks =
            r.marksObtained !== null &&
            r.marksObtained !== undefined &&
            String(r.marksObtained).trim() !== "";
          return (
            <span className="font-mono text-xs font-medium text-slate-700">
              {hasMarks ? r.marksObtained : "-"}
            </span>
          );
        },
        className: "w-32 text-center",
      },
      {
        header: "Correct / Total",
        cell: (r) => {
          const hasCorrect =
            r.correctAnswerCount !== null && r.correctAnswerCount !== undefined;
          const hasTotal =
            r.totalQuestionCount !== null && r.totalQuestionCount !== undefined;
          const display =
            hasCorrect && hasTotal
              ? `${r.correctAnswerCount}/${r.totalQuestionCount}`
              : hasCorrect || hasTotal
              ? `${hasCorrect ? r.correctAnswerCount : "-"}/${hasTotal ? r.totalQuestionCount : "-"}`
              : "-";
          return (
            <span className="font-mono text-xs font-medium text-slate-700">
              {display}
            </span>
          );
        },
        className: "w-32 text-center",
      },
      {
        header: "Result",
        cell: (r) => {
          const raw =
            r.result === null || r.result === undefined
              ? ""
              : String(r.result).trim().toUpperCase();
          const isPass =
            raw === "TRUE" ||
            raw === "ACTIVE" ||
            raw === "PASS" ||
            raw === "PASSED" ||
            raw === "SUCCESS" ||
            raw === "COMPLETED";
          const isFail =
            raw === "FALSE" ||
            raw === "INACTIVE" ||
            raw === "FAIL" ||
            raw === "FAILED";

          const displayLabel = !raw
            ? "-"
            : isPass
            ? "Passed"
            : isFail
            ? "Failed"
            : String(r.result);

          return (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                isPass
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : isFail
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : "bg-slate-100 text-slate-700 border-slate-200"
              }`}
            >
              {isPass && <CheckCircle2 className="h-3 w-3" />}
              {isFail && <XCircle className="h-3 w-3" />}
              {displayLabel}
            </span>
          );
        },
        className: "w-28 text-center",
      },
      {
        header: "Retake Count",
        cell: (r) => (
          <span className="text-xs font-mono text-slate-700">
            {r.retakeCount ?? 0}
          </span>
        ),
        className: "w-28 text-center",
      },
      {
        header: "Date",
        cell: (r) => (
          <span className="text-xs text-slate-600 font-mono">
            {r.date || "—"}
          </span>
        ),
      },
      {
        header: "Completion Date",
        cell: (r) => (
          <span className="text-xs text-slate-600 font-mono">
            {r.completionDate || "—"}
          </span>
        ),
      },
      {
        header: "Completion Time",
        cell: (r) => (
          <span className="text-xs text-slate-600 font-mono">
            {r.completionTime || "—"}
          </span>
        ),
      },
    ];

    return cols;
  }, []);

  return (
    <>
      <PageHeader
        title="Manage Assessment Results"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Assessment Results" },
        ]}
      />

      {canRead ? (
        <DataTable
          title="Assessment Results List"
          logoSrc="/logo.png"
          columns={columns}
          data={pageData.content}
          getRowId={(r) => r.id}
          loading={isPending}
          emptyMessage={
            activeSearch
              ? `No assessment results matching "${activeSearch}"`
              : "No assessment results found"
          }
          action={
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Search Input beside Refresh matching Courses list */}
              <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <Input
                  placeholder="Search participant, course, trainer..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="h-8 w-44 pl-8 pr-14 text-xs sm:w-64"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={handleSearchClear}
                    className="absolute right-2 text-[11px] text-slate-400 hover:text-slate-600"
                  >
                    Clear
                  </button>
                )}
                <Button type="submit" variant="ghost" size="sm" className="hidden">
                  Search
                </Button>
              </form>

              {/* Refresh button */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setPage(1);
                  loadAssessmentResults(1, activeSearch, true);
                }}
                disabled={isPending}
                className="gap-1.5 text-slate-600"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">Refresh</span>
              </Button>

              {/* Export button */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setExportOpen(true)}
                className="gap-1.5 text-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Export</span>
              </Button>

              {/* Assessment Summary button */}
              <Button asChild size="sm" className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white">
                <Link href="/reports/assessment-summary">
                  <BarChart3 className="h-4 w-4" />
                  Assessment Summary
                </Link>
              </Button>
            </div>
          }
          pagination={{
            page,
            pageSize,
            totalElements: pageData.totalElements,
            totalPages: pageData.totalPages,
            onPageChange: handlePageChange,
          }}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500 shadow-sm">
          <p className="text-sm">You do not have permission to view assessment results.</p>
        </div>
      )}

      <Dialog open={exportOpen} onOpenChange={setExportOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Export Assessment Results</DialogTitle>
            <DialogDescription>
              Select a date range to export assessment results as CSV.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="export-from" className="text-xs font-semibold text-slate-700">
                From Date <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="export-from"
                type="date"
                value={exportFrom}
                onChange={(e) => setExportFrom(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="export-to" className="text-xs font-semibold text-slate-700">
                To Date <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="export-to"
                type="date"
                value={exportTo}
                onChange={(e) => setExportTo(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="export-completion-status" className="text-xs font-semibold text-slate-700">
                Completion Status
              </Label>
              <select
                id="export-completion-status"
                value={exportCompletionStatus}
                onChange={(e) =>
                  setExportCompletionStatus(e.target.value as "" | "true" | "false")
                }
                className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">ALL</option>
                <option value="true">COMPLETED</option>
                <option value="false">NOT COMPLETED</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setExportOpen(false)}
              disabled={isExporting}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isExporting}
              onClick={async () => {
                if (!exportFrom || !exportTo) {
                  toastError("Please select both From Date and To Date.");
                  return;
                }
                if (exportFrom > exportTo) {
                  toastError("From Date cannot be after To Date.");
                  return;
                }
                setIsExporting(true);
                try {
                  const res = await exportAssessmentResultsAction(
                    `${exportFrom}T00:00:00`,
                    `${exportTo}T23:59:59`,
                    exportCompletionStatus || undefined
                  );
                  if (res.success && res.data !== undefined) {
                    const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = res.filename || "assessment_results.csv";
                    a.click();
                    URL.revokeObjectURL(url);
                    success("Assessment results exported successfully");
                    setExportOpen(false);
                  } else {
                    toastError(res.error || "Failed to export assessment results.");
                  }
                } finally {
                  setIsExporting(false);
                }
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
            >
              {isExporting && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              Export CSV
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
