import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PublicReportView } from "@/components/report/PublicReportView";
import { ReportLoadingSkeleton } from "@/components/report/ReportLoadingSkeleton";
import { getPublicReport } from "@/lib/reports/service";

export const metadata: Metadata = {
  title: "LLM Cost Optimization Report — Meterline",
  description:
    "Shareable breakdown of LLM monthly spend, savings levers, and model tier comparisons.",
};

async function ReportContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ slug: string }>;
}) {
  const { slug } = await paramsPromise;
  const report = await getPublicReport(slug);

  if (report === null) {
    notFound();
  }

  return <PublicReportView report={report} />;
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<ReportLoadingSkeleton />}>
      <ReportContent paramsPromise={params} />
    </Suspense>
  );
}
