"use server";

import { cookies } from "next/headers";
import { config } from "@/config/env";
import { ACCESS_COOKIE } from "@/lib/auth-cookies";
import { getCurrentUser } from "@/lib/auth-server";
import { hasPermission } from "@/lib/auth-jwt";
import { getAllLanguagesAction } from "@/features/languages/action";
import { getCoursesAction } from "@/features/courses/action";
import { getTrainersAction } from "@/features/trainers/action";
import { getCityDivisionsAction, getCityRegionsAction } from "@/features/cities/action";

export type ExportReportResult = {
  success: boolean;
  data?: string;
  filename?: string;
  error?: string;
  message?: string;
};

async function fetchCsvReport(pathWithQuery: string, defaultFilename: string): Promise<ExportReportResult> {
  const user = await getCurrentUser();
  const userPerms = user ? [...user.roles, ...user.permissions] : [];

  const allowedPermissions = [
    "audit.read",
    "reports.read",
    "reports.export",
    "reports.create",
    "courses.read",
    "participants-results.export",
    "on-demand-videos-pending-assessments.export",
    "virtual-training-division.export",
    "virtual-training-region.export",
    "module-wise-summary.read",
    "module-wise-summary.export",
    "assessment-summary.read",
    "trainer-wise-summary.read",
    "trainer-wise-summary.export",
    "trainer-ip-report.export",
    "trainer-access-log.export",
    "request-training.export",
    "register-training.export",
    "data.export",
    "system.all",
  ];

  if (!hasPermission(userPerms, allowedPermissions)) {
    return {
      success: false,
      error: "You do not have permission to generate reports.",
    };
  }

  const token = (await cookies()).get(ACCESS_COOKIE)?.value;

  try {
    const res = await fetch(`${config.apiBaseUrl}${pathWithQuery}`, {
      headers: {
        accept: "*/*",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      cache: "no-store",
    });

    if (!res.ok) {
      let errMsg = `Failed to generate report (${res.status})`;
      try {
        const json = await res.json();
        if (json?.message) errMsg = json.message;
        else if (json?.error) errMsg = json.error;
      } catch {
        const text = await res.text();
        if (text) errMsg = text;
      }
      console.error(`Export failed for ${pathWithQuery}:`, errMsg);
      return {
        success: false,
        error: errMsg,
      };
    }

    const contentDisposition = res.headers.get("content-disposition");
    let filename = defaultFilename;
    if (contentDisposition) {
      const match = contentDisposition.match(/filename\*?=['"]?(?:UTF-\d['"]*)?([^;\r\n"']*)['"]?/i);
      if (match && match[1]) {
        filename = decodeURIComponent(match[1]);
      }
    }

    const data = await res.text();
    return {
      success: true,
      data,
      filename,
      message: "Report generated successfully",
    };
  } catch (error) {
    console.error(`Export error for ${pathWithQuery}:`, error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to generate report.",
    };
  }
}

export type ParticipantsReportParams = {
  modeOfTraining?: string;
  division?: string;
  region?: string;
  trainer?: string;
  languageId?: string;
  courseId?: string;
  startDate?: string;
  endDate?: string;
};

export async function exportParticipantsResultAction(params: ParticipantsReportParams): Promise<ExportReportResult> {
  const query = new URLSearchParams({
    modeOfTraining: params.modeOfTraining ?? "",
    division: params.division ?? "",
    region: params.region ?? "",
    trainer: params.trainer ?? "",
    languageId: params.languageId ?? "",
    courseId: params.courseId ?? "",
    startDate: params.startDate ?? "",
    endDate: params.endDate ?? "",
  });

  return fetchCsvReport(`/v1/report/participants/export?${query.toString()}`, "participants-result.csv");
}

export type OnDemandVideoReportParams = {
  courseId?: string;
  startDate?: string;
  endDate?: string;
  languageId?: string;
};

export async function exportOnDemandVideoAction(params: OnDemandVideoReportParams): Promise<ExportReportResult> {
  const query = new URLSearchParams({
    courseId: params.courseId ?? "",
    startDate: params.startDate ?? "",
    endDate: params.endDate ?? "",
    languageId: params.languageId ?? "",
  });

  return fetchCsvReport(`/v1/report/on-demand-video/export?${query.toString()}`, "on-demand-video-pending-assessment.csv");
}

export type VirtualTrainingDivisionReportParams = {
  division?: string;
  region?: string;
  languageId?: string;
  courseId?: string;
  startDate?: string;
  endDate?: string;
};

export async function exportVirtualTrainingDivisionAction(params: VirtualTrainingDivisionReportParams): Promise<ExportReportResult> {
  const query = new URLSearchParams({
    division: params.division ?? "",
    region: params.region ?? "",
    languageId: params.languageId ?? "",
    courseId: params.courseId ?? "",
    startDate: params.startDate ?? "",
    endDate: params.endDate ?? "",
  });

  return fetchCsvReport(`/v1/report/virtual-training-division/export?${query.toString()}`, "virtual-training-division.csv");
}

export type VirtualTrainingRegionReportParams = {
  division?: string;
  region?: string;
  languageId?: string;
  courseId?: string;
  startDate?: string;
  endDate?: string;
};

export async function exportVirtualTrainingRegionAction(params: VirtualTrainingRegionReportParams): Promise<ExportReportResult> {
  const query = new URLSearchParams({
    division: params.division ?? "",
    region: params.region ?? "",
    languageId: params.languageId ?? "",
    courseId: params.courseId ?? "",
    startDate: params.startDate ?? "",
    endDate: params.endDate ?? "",
  });

  return fetchCsvReport(`/v1/report/virtual-training-region/export?${query.toString()}`, "virtual-training-region.csv");
}

export type CourseWiseAssessmentReportParams = {
  modeOfTraining?: string;
  division?: string;
  region?: string;
  trainer?: string;
  trainerId?: string;
  languageId?: string;
  courseId?: string;
  startDate?: string;
  endDate?: string;
};

export async function exportCourseWiseAssessmentAction(params: CourseWiseAssessmentReportParams): Promise<ExportReportResult> {
  const trainerVal = params.trainer || params.trainerId || "";
  const query = new URLSearchParams({
    modeOfTraining: params.modeOfTraining ?? "",
    division: params.division ?? "",
    region: params.region ?? "",
    trainer: trainerVal,
    trainerId: trainerVal,
    languageId: params.languageId ?? "",
    courseId: params.courseId ?? "",
    startDate: params.startDate ?? "",
    endDate: params.endDate ?? "",
  });

  return fetchCsvReport(`/v1/report/module-wise-summary/export?${query.toString()}`, "module-wise-assessment.csv");
}

export type TrainerAccessLogsParams = {
  startDate?: string;
  endDate?: string;
  trainerId?: string;
};

export async function exportTrainerAccessLogsAction(params: TrainerAccessLogsParams): Promise<ExportReportResult> {
  const query = new URLSearchParams({
    startDate: params.startDate ?? "",
    endDate: params.endDate ?? "",
    trainerId: params.trainerId ?? "",
  });

  return fetchCsvReport(
    `/v1/report/trainers-access-log-report/export?${query.toString()}`,
    "trainer-access-logs.csv"
  );
}

export type TrainerIpReportParams = {
  startDate?: string;
  endDate?: string;
  trainerId?: string;
};

export async function exportTrainerIpReportAction(params: TrainerIpReportParams): Promise<ExportReportResult> {
  const query = new URLSearchParams({
    startDate: params.startDate ?? "",
    endDate: params.endDate ?? "",
    trainerId: params.trainerId ?? "",
  });

  return fetchCsvReport(
    `/v1/report/trainers-assessment-ip-report/export?${query.toString()}`,
    "trainer-ip-report.csv"
  );
}

export type TrainerWiseSummaryReportParams = {
  division?: string;
  region?: string;
  languageId?: string;
  courseId?: string;
  startDate?: string;
  endDate?: string;
};

export async function exportTrainerWiseSummaryAction(params: TrainerWiseSummaryReportParams): Promise<ExportReportResult> {
  const query = new URLSearchParams({
    division: params.division ?? "",
    region: params.region ?? "",
    languageId: params.languageId ?? "",
    courseId: params.courseId ?? "",
    startDate: params.startDate ?? "",
    endDate: params.endDate ?? "",
  });

  return fetchCsvReport(
    `/v1/report/trainer-wise-summary/export?${query.toString()}`,
    "trainer-wise-summary.csv"
  );
}

export type RequestTrainingReportParams = {
  from?: string;
  to?: string;
  startDate?: string;
  endDate?: string;
};

export async function exportRequestTrainingAction(params: RequestTrainingReportParams = {}): Promise<ExportReportResult> {
  const fromVal = params.from ?? params.startDate ?? "";
  const toVal = params.to ?? params.endDate ?? "";
  const query = new URLSearchParams({
    from: fromVal,
    to: toVal,
  });

  return fetchCsvReport(
    `/v1/request-training/export?${query.toString()}`,
    "request-training.csv"
  );
}

export type RegisterTrainingReportParams = {
  from?: string;
  to?: string;
  startDate?: string;
  endDate?: string;
};

export async function exportRegisterTrainingAction(params: RegisterTrainingReportParams = {}): Promise<ExportReportResult> {
  const fromVal = params.from ?? params.startDate ?? "";
  const toVal = params.to ?? params.endDate ?? "";
  const query = new URLSearchParams({
    from: fromVal,
    to: toVal,
  });

  return fetchCsvReport(
    `/v1/register-training/export?${query.toString()}`,
    "register-training.csv"
  );
}

export async function getRegionsByDivisionAction(division?: string): Promise<{
  success: boolean;
  data: string[];
  message?: string;
  error?: string;
}> {
  return getCityRegionsAction(division);
}

export async function getReportFilterOptionsAction(options?: {
  fields?: string[];
  divisionPermission?: string | string[];
}) {
  const user = await getCurrentUser();
  const shouldFetchDivisions =
    !options?.fields || options.fields.includes("division");

  const [langRes, coursesRes, trainersRes, divisionsRes, regionsRes] = await Promise.all([
    getAllLanguagesAction(),
    getCoursesAction({ status: "ACTIVE", size: 100 }),
    getTrainersAction({ size: 200 }),
    shouldFetchDivisions
      ? getCityDivisionsAction(options?.divisionPermission)
      : Promise.resolve({ success: true, data: [] as string[] }),
    getCityRegionsAction(),
  ]);

  return {
    userEmail: user?.email || "satyam.pattnaik@stetig.in",
    divisions: divisionsRes.success && Array.isArray(divisionsRes.data) ? divisionsRes.data : [],
    regions: regionsRes.success && Array.isArray(regionsRes.data) ? regionsRes.data : [],
    languages:
      langRes.success && Array.isArray(langRes.data)
        ? langRes.data.map((l: { languageId?: string | number; id?: string | number; language?: string; languageCode?: string | null }, idx: number) => {
            const id = l.languageId ?? l.id ?? String(idx + 1);
            return {
              id: String(id),
              name: l.language || l.languageCode || `Language ${id}`,
            };
          })
        : [],
    courses:
      coursesRes.success && coursesRes.data?.content
        ? coursesRes.data.content.map((c: { id?: string | number; courseId?: string | number; courseName?: string }, idx: number) => {
            const id = c.id ?? c.courseId ?? String(idx + 1);
            return {
              id: String(id),
              name: c.courseName || `Course #${id}`,
            };
          })
        : [],
    trainers:
      trainersRes.success && trainersRes.data?.content
        ? trainersRes.data.content.map((t: { id?: string | number; firstName?: string; lastName?: string; email?: string }, idx: number) => {
            const id = t.id ?? String(idx + 1);
            const name = [t.firstName, t.lastName].filter(Boolean).join(" ") || t.email || `Trainer #${id}`;
            return {
              id: String(id),
              name,
            };
          })
        : [],
  };
}
