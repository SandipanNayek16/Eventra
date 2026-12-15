import EventGallery from "@/components/workspace/EventGallery";
export default async function EventsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <EventGallery initialStatus={status} />;
}
