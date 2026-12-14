import Link from "@/components/AppLink";
export default function Help() {
  return (
    <main className="ws-page">
      <header>
        <p>WORKSPACE GUIDE</p>
        <h1>From idea to a full room.</h1>
      </header>
      <div className="ws-event-grid">
        {[
          [
            "01",
            "Create your event",
            "Set the schedule and event timezone, choose ticket capacities, and customize registration questions.",
            "/events/new",
          ],
          [
            "02",
            "Design and publish",
            "Choose a template, edit sections in the builder, and review your preview. Saving keeps a draft; publishing updates the public page.",
            "/templates",
          ],
          [
            "03",
            "Welcome your attendees",
            "Search registrations, review answers and delivery status, and export a CSV from an event’s participant workspace.",
            "/attendees",
          ],
          [
            "04",
            "Learn from every gathering",
            "Review registration trends and ticket capacity across your organization or open one event’s detailed analytics.",
            "/analytics",
          ],
        ].map(([step, title, description, href]) => (
          <article className="ws-preferences" key={step}>
            <small>{step}</small>
            <h2>{title}</h2>
            <p>{description}</p>
            <Link href={href}>Open workspace →</Link>
          </article>
        ))}
      </div>
      <section className="ws-preferences">
        <h2>Keyboard shortcuts</h2>
        <p>
          Ctrl/Cmd + K opens workspace search. Use arrow keys to move through
          commands, Enter to navigate, and Escape to close a dialog. Tab moves
          through every control.
        </p>
        <h2>Privacy and publishing</h2>
        <p>
          Draft images and attendee records remain organization-private.
          Published event media is visible to guests; unpublishing revokes that
          public access. Capacity is checked transactionally at registration.
        </p>
      </section>
    </main>
  );
}
