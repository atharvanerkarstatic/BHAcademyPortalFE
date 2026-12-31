"use client";

import { ReportPageLayout } from "@/features/reports/components/report-page-layout";
import { exportParticipantsResultAction } from "@/features/reports/action";

export default function ParticipantsResultReportPage() {
  return (
    <ReportPageLayout
      title="Participants Result"
      exportPermission={["participants-results.export", "reports.export", "reports.read", "audit.read", "system.all"]}
      divisionPermission={["participants-results.export", "reports.export", "reports.read", "audit.read"]}
      fields={["modeOfTraining", "division", "region", "trainer", "language", "course", "dateRange"]}
      hideFieldsOnPhysical={["division", "region", "trainer", "language", "course"]}
      onGenerate={async (filters) => {
        if (filters.modeOfTraining === "PHYSICAL") {
          return exportParticipantsResultAction({
            modeOfTraining: "PHYSICAL",
            startDate: filters.startDate,
            endDate: filters.endDate,
          });
        }
        return exportParticipantsResultAction({
          modeOfTraining: filters.modeOfTraining || "VIRTUAL",
          division: filters.division,
          region: filters.region,
          trainer: filters.trainer,
          languageId: filters.languageId,
          courseId: filters.courseId,
          startDate: filters.startDate,
          endDate: filters.endDate,
        });
      }}
    />
  );
}

