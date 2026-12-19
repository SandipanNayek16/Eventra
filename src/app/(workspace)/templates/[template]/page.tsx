import { notFound } from "next/navigation";
import { z } from "zod";
import Link from "@/components/AppLink";
import EventLandingRenderer from "@/components/EventLandingRenderer";
import Image from "next/image";
export default async function TemplatePreview({
  params,
}: {
  params: Promise<{ template: string }>;
}) {
  const parsed = z
    .enum(["editorial", "poster", "minimal", "obsidian", "pulse"])
    .safeParse((await params).template);
  if (!parsed.success) notFound();
  const template = parsed.data;
  return (
    <div className="ws-template-preview">
      <header className="ws-preferences">
        <div className="ws-template-preview-art" data-template-preview-art={template} aria-hidden="true">
          <Image src={`/templates/${template}.webp`} alt="" width={720} height={405} sizes="200px" />
        </div>
        <p>TEMPLATE PREVIEW · SAMPLE CONTENT</p>
        <h1>{template[0].toUpperCase() + template.slice(1)}</h1>
        <p>
          This is a design demonstration, not an actual event. Registration is
          disabled.
        </p>
        <Link className="ws-create" href={`/events/new?template=${template}`}>
          Use this template
        </Link>
        <Link href="/templates">Back to templates</Link>
      </header>
      <EventLandingRenderer
        event={{
          name: "The Creative Assembly",
          description:
            "A day of conversation, fresh perspectives and shared inspiration.",
          category: "Design & Community",
          mode: "In person",
          venue: "Your venue, your city",
          organizerName: "Your organization",
          organizerEmail: "",
          organizerPhone: "",
          startsAt: "2027-06-12T10:00:00Z",
          timeZone: "UTC",
          bannerUrl: null,
          logoUrl: null,
          themeColor: "#c4ff70",
          capacity: 100,
          registrationsCount: 0,
          pageConfig: {
            template,
            headline: "Meet. Make. Remember.",
            highlights: ["New ideas", "Shared experiences"],
            sections: ["About the event"],
            content: {
              "About the event":
                "Replace this sample with your own story. Every section, type style and registration field can be edited in the event builder.",
            },
          },
          formConfig: [],
          organization: { name: "Your organization" },
          tickets: [],
        }}
        sidePanel={
          <section className="public-ticket">
            <h2>Your registration panel</h2>
            <p>Your ticket choices and registration questions appear here.</p>
            <button disabled>Preview only</button>
          </section>
        }
      />
    </div>
  );
}
