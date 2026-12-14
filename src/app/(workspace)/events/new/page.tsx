import EventEditor from "@/components/EventEditor";
import { z } from "zod";
export default async function NewEvent({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const { template } = await searchParams;
  const choice = z
    .enum(["editorial", "poster", "minimal", "obsidian", "pulse"])
    .catch("editorial")
    .parse(template);
  return <EventEditor initialTemplate={choice} />;
}
