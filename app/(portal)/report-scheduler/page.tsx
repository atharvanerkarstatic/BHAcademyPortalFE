"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { CalendarClock, Loader2, Pencil, RefreshCw, Trash2 } from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { DataTable, type Column } from "@/components/common/data-table";
import { StatusText } from "@/components/common/status-text";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import {
  createScheduledReportAction,
  updateScheduledReportAction,
  deleteScheduledReportAction,
  getScheduledReportFilterOptionsAction,
  getScheduledReportsAction,
} from "@/features/report-scheduler/action";
import type {
  ScheduledReportFilterOptions,
  ScheduledReportItem,
  ScheduledReportPageResponse,
} from "@/features/report-scheduler/types";

const PERIOD_OPTIONS = [
  { value: "MTD", label: "MTD (Month to Date)" },
  { value: "YTD", label: "YTD (Year to Date)" },
  { value: "WTD", label: "WTD (Week to Date)" },
];

const FREQUENCY_OPTIONS = [
  { value: "DAILY", label: "Daily (Will be generated at mid night daily)" },
  { value: "WEEKLY", label: "Weekly" },
  { value: "MONTHLY", label: "Monthly" },
];

const selectClassName =
  "flex h-9 w-full rounded-md border border-slate-200 bg-white px-3 py-1 text-xs shadow-2xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50";

export default function ReportSchedulerPage() {
  const [mounted, setMounted] = useState(false);
  const { success, error: toastError } = useToast();

  useEffect(() => {
    setMounted(true);
  }, []);
  const [isPending, startTransition] = useTransition();
  const [isSubmitting, startSubmitTransition] = useTransition();

  // Filter options state
  const [filterOptions, setFilterOptions] = useState<ScheduledReportFilterOptions>({
    modeOfTraining: [],
    divisions: [],
    regions: [],
    trainers: [],
    languages: [],
    courses: [],
  });
  const [loadingFilters, setLoadingFilters] = useState(false);

  // Form state
  const [modeOfTraining, setModeOfTraining] = useState("ALL");
  const [division, setDivision] = useState("ALL");
  const [region, setRegion] = useState("ALL");
  const [trainer, setTrainer] = useState("ALL");
  const [language, setLanguage] = useState("ALL");
  const [course, setCourse] = useState("ALL");
  const [period, setPeriod] = useState("MTD");
  const [frequency, setFrequency] = useState("DAILY");
  const [emailIds, setEmailIds] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingStatus, setEditingStatus] = useState<boolean>(true);
  const [reportToDelete, setReportToDelete] = useState<ScheduledReportItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Table state
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [pageData, setPageData] = useState<ScheduledReportPageResponse>({
    content: [],
    page: 1,
    size: pageSize,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
    hasNext: false,
    hasPrevious: false,
  });

  const loadScheduledReports = useCallback(
    (targetPage: number, showToast = false) => {
      startTransition(async () => {
        const res = await getScheduledReportsAction({
          page: targetPage,
          size: pageSize,
        });
        if (res.success && res.data) {
          setPageData(res.data);
          if (showToast) success("Scheduled reports refreshed");
        } else {
          toastError(res.error || "Failed to load scheduled reports.");
        }
      });
    },
    [success, toastError]
  );

  // Initial load: filter options and scheduled reports
  useEffect(() => {
    (async () => {
      const optsRes = await getScheduledReportFilterOptionsAction();
      if (optsRes.success && optsRes.data) {
        setFilterOptions(optsRes.data);
      }
    })();

    loadScheduledReports(1);
  }, [loadScheduledReports]);

  // Refetch filter options whenever modeOfTraining, division, region, or trainer changes
  const refreshFilterOptions = async (params: {
    modeOfTraining: string;
    division: string;
    region: string;
    trainer: string;
  }) => {
    setLoadingFilters(true);
    try {
      const res = await getScheduledReportFilterOptionsAction(params);
      if (res.success && res.data) {
        setFilterOptions(res.data);
      }
    } finally {
      setLoadingFilters(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const cleanEmails = emailIds
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .join(", ");

    if (!cleanEmails) {
      toastError("Please enter at least one email address.");
      return;
    }

    startSubmitTransition(async () => {
      const res = editingId
        ? await updateScheduledReportAction(editingId, {
            modeOfTraining,
            division,
            region,
            trainer,
            language,
            course,
            period,
            frequency,
            emailIds: cleanEmails,
            status: editingStatus,
          })
        : await createScheduledReportAction({
            modeOfTraining,
            division,
            region,
            trainer,
            language,
            course,
            period,
            frequency,
            emailIds: cleanEmails,
          });

      if (res.success) {
        success(
          res.message ||
            (editingId ? "Scheduled report updated successfully" : "Scheduled report created successfully")
        );
        setEditingId(null);
        setEmailIds("");
        setPage(1);
        loadScheduledReports(1);
      } else {
        toastError(res.error || "Failed to save scheduled report.");
      }
    });
  };

  const columns: Column<ScheduledReportItem>[] = useMemo(
    () => [
      {
        header: "Report Name",
        accessorKey: "reportName",
        className: "font-medium text-slate-900",
      },
      {
        header: "Period & Frequency",
        cell: (r) => (
          <span className="text-xs text-slate-700">
            {r.period?.toLowerCase()} / {r.frequency?.toLowerCase()}
          </span>
        ),
      },
      {
        header: "Scheduled By",
        accessorKey: "scheduledBy",
        className: "text-xs text-slate-700",
      },
      {
        header: "Filters",
        cell: (r) => (
          <div className="space-y-0.5 text-xs text-slate-600">
            <div>Mode of Training: {r.filters?.modeOfTraining?.label || "All"}</div>
            <div>Division: {r.filters?.division?.label || "All"}</div>
            <div>Region: {r.filters?.region?.label || "All"}</div>
            <div>Trainer: {r.filters?.trainer?.label || "All"}</div>
            <div>Language: {r.filters?.language?.label || "All"}</div>
            <div>Course: {r.filters?.course?.label || "All"}</div>
          </div>
        ),
      },
      {
        header: "Last Generated On",
        cell: (r) => (
          <span className="text-xs text-slate-600 font-mono">
            {r.lastGeneratedOn || "-"}
          </span>
        ),
      },
      {
        header: "Email ID's",
        cell: (r) => (
          <div className="max-w-xs space-y-0.5 text-xs text-slate-700 break-all">
            {(r.emailIds || []).map((email, idx) => (
              <div key={idx}>{email}</div>
            ))}
          </div>
        ),
      },
      {
        header: "Status",
        cell: (r) => <StatusText active={r.status} />,
        className: "w-24",
      },
      {
        header: "Actions",
        cell: (r) => (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                const m = r.filters?.modeOfTraining?.value || "ALL";
                const d = r.filters?.division?.value || "ALL";
                const reg = r.filters?.region?.value || "ALL";
                const t = r.filters?.trainer?.value || "ALL";
                const l = r.filters?.language?.value || "ALL";
                const c = r.filters?.course?.value || "ALL";
                setEditingId(r.id);
                setEditingStatus(r.status);
                setModeOfTraining(m);
                setDivision(d);
                setRegion(reg);
                setTrainer(t);
                setLanguage(l);
                setCourse(c);
                setPeriod(r.period || "MTD");
                setFrequency(r.frequency || "DAILY");
                setEmailIds((r.emailIds || []).join(", "));
                refreshFilterOptions({
                  modeOfTraining: m,
                  division: d,
                  region: reg,
                  trainer: t,
                });
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="text-blue-600 hover:bg-blue-50 hover:text-blue-700"
              title="Edit Scheduled Report"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setReportToDelete(r)}
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              title="Delete Scheduled Report"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ),
        className: "w-24 text-right",
      },
    ],
    []
  );

  if (!mounted) {
    return null;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automated Report Scheduler"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Report Scheduler" },
        ]}
      />

      {/* Scheduler Form Card */}
      <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <CardHeader className="border-b px-6 py-3 bg-white flex flex-row items-center gap-2">
          <CalendarClock className="h-4 w-4 text-blue-600" />
          <CardTitle className="text-sm font-bold text-slate-900">Scheduler</CardTitle>
        </CardHeader>

        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-4">
            {/* Mode of Training */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="modeOfTraining" className="text-xs font-semibold text-slate-700 sm:text-right">
                Mode of Training
              </Label>
              <div className="sm:col-span-3">
                <select
                  id="modeOfTraining"
                  value={modeOfTraining}
                  onChange={(e) => {
                    const next = e.target.value;
                    setModeOfTraining(next);
                    setRegion("ALL");
                    refreshFilterOptions({
                      modeOfTraining: next,
                      division,
                      region: "ALL",
                      trainer,
                    });
                  }}
                  className={selectClassName}
                >
                  <option value="ALL">All</option>
                  {filterOptions.modeOfTraining.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Division */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="division" className="text-xs font-semibold text-slate-700 sm:text-right">
                Division
              </Label>
              <div className="sm:col-span-3">
                <select
                  id="division"
                  value={division}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDivision(next);
                    setRegion("ALL");
                    refreshFilterOptions({
                      modeOfTraining,
                      division: next,
                      region: "ALL",
                      trainer,
                    });
                  }}
                  className={selectClassName}
                >
                  <option value="ALL">All Divisions</option>
                  {filterOptions.divisions.map((div) => (
                    <option key={div} value={div}>
                      {div}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Region */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="region" className="text-xs font-semibold text-slate-700 sm:text-right">
                Region
              </Label>
              <div className="sm:col-span-3">
                <select
                  id="region"
                  value={region}
                  onChange={(e) => {
                    const next = e.target.value;
                    setRegion(next);
                    refreshFilterOptions({
                      modeOfTraining,
                      division,
                      region: next,
                      trainer,
                    });
                  }}
                  disabled={loadingFilters}
                  className={selectClassName}
                >
                  <option value="ALL">
                    {loadingFilters ? "Loading..." : "All Regions"}
                  </option>
                  {filterOptions.regions.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Trainer */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="trainer" className="text-xs font-semibold text-slate-700 sm:text-right">
                Trainer
              </Label>
              <div className="sm:col-span-3">
                <select
                  id="trainer"
                  value={trainer}
                  onChange={(e) => {
                    const next = e.target.value;
                    setTrainer(next);
                    refreshFilterOptions({
                      modeOfTraining,
                      division,
                      region,
                      trainer: next,
                    });
                  }}
                  className={selectClassName}
                >
                  <option value="ALL">All Trainers</option>
                  {filterOptions.trainers.map((t) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Languages */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="language" className="text-xs font-semibold text-slate-700 sm:text-right">
                Languages
              </Label>
              <div className="sm:col-span-3">
                <select
                  id="language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className={selectClassName}
                >
                  <option value="ALL">All Languages</option>
                  {filterOptions.languages.map((lang) => (
                    <option key={lang.id} value={String(lang.id)}>
                      {lang.language}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Courses */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="course" className="text-xs font-semibold text-slate-700 sm:text-right">
                Courses
              </Label>
              <div className="sm:col-span-3">
                <select
                  id="course"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  className={selectClassName}
                >
                  <option value="ALL">All Courses</option>
                  {(filterOptions.courses || []).map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name || c.title || c.courseName || `Course ${c.id}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Section Header */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
              <div className="hidden sm:block" />
              <div className="sm:col-span-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600">
                  SCHEDULE REPORT:
                </h3>
              </div>
            </div>

            {/* Period */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="period" className="text-xs font-semibold text-slate-700 sm:text-right">
                Period
              </Label>
              <div className="sm:col-span-3">
                <select
                  id="period"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className={selectClassName}
                >
                  {PERIOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Frequency */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="frequency" className="text-xs font-semibold text-slate-700 sm:text-right">
                Frequency
              </Label>
              <div className="sm:col-span-3">
                <select
                  id="frequency"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className={selectClassName}
                >
                  {FREQUENCY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Email IDs */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-start gap-4">
              <Label htmlFor="emailIds" className="text-xs font-semibold text-slate-700 sm:text-right pt-2">
                Enter Email Id&apos;s <span className="text-rose-500">*</span>
              </Label>
              <div className="sm:col-span-3 space-y-1">
                <Textarea
                  id="emailIds"
                  value={emailIds}
                  onChange={(e) => setEmailIds(e.target.value)}
                  placeholder="e.g. user1@example.com, user2@example.com"
                  rows={3}
                  className="text-xs"
                  required
                />
                <p className="text-[11px] text-slate-500">
                  You can enter multiple emails, separated by comma
                </p>
              </div>
            </div>

            {/* Submit Button */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
              <div className="hidden sm:block" />
              <div className="sm:col-span-3 flex items-center gap-3">
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-5"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      {editingId ? "Updating..." : "Scheduling..."}
                    </>
                  ) : editingId ? (
                    "Update Report"
                  ) : (
                    "Schedule Report"
                  )}
                </Button>
                {editingId && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={() => {
                      setEditingId(null);
                      setEmailIds("");
                    }}
                    className="text-xs"
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Scheduled Reports Table */}
      <DataTable
        title="Scheduled Reports"
        logoSrc="/logo.png"
        columns={columns}
        data={pageData.content}
        getRowId={(r) => String(r.id)}
        loading={isPending}
        emptyMessage="No scheduled reports found"
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setPage(1);
              loadScheduledReports(1, true);
            }}
            disabled={isPending}
            className="gap-1.5 text-slate-600"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        }
        pagination={{
          page,
          pageSize,
          totalElements: pageData.totalElements,
          totalPages: pageData.totalPages,
          onPageChange: (nextPage) => {
            setPage(nextPage);
            loadScheduledReports(nextPage);
          },
        }}
      />

      <AlertDialog
        open={Boolean(reportToDelete)}
        onOpenChange={(open) => !open && setReportToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Scheduled Report?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this scheduled report ({reportToDelete?.reportName})? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={async (e) => {
                e.preventDefault();
                if (!reportToDelete) return;
                setIsDeleting(true);
                try {
                  const res = await deleteScheduledReportAction(reportToDelete.id);
                  if (res.success) {
                    success(res.message || "Scheduled report deleted successfully");
                    setReportToDelete(null);
                    loadScheduledReports(page);
                  } else {
                    toastError(res.error || "Failed to delete scheduled report.");
                  }
                } finally {
                  setIsDeleting(false);
                }
              }}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
