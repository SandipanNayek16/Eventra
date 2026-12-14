import AnalyticsDashboard from "@/components/AnalyticsDashboard";

export default async function EventAnalytics({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AnalyticsDashboard eventId={id} />;
}
