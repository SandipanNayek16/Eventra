import EventEditor from "@/components/EventEditor";
import { z } from "zod";
import { eventTemplateIds } from "@/lib/event-template-presets";
export default async function NewEvent({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const { template } = await searchParams;
  const choice = z
    .enum(eventTemplateIds)
    .catch("editorial")
    .parse(template);
  return <EventEditor key={choice} initialTemplate={choice} />;
}
