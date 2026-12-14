import Link from "@/components/AppLink";
export default function Templates() {
  return (
    <main className="ws-page">
      <header>
        <p>THE FIRST IMPRESSION</p>
        <h1>A stage for every story.</h1>
        <p>
          Five working page layouts. Choose a starting point and make it yours
          in the builder.
        </p>
      </header>
      <div className="ws-event-grid">
        {[
          [
            "obsidian",
            "Obsidian",
            "A cinematic dark stage with lime accents for conferences and creative communities.",
          ],
          [
            "pulse",
            "Pulse",
            "Electric coral and oversized typography for music, festivals and live experiences.",
          ],
          [
            "editorial",
            "Editorial",
            "Immersive photography and refined typography for talks, culture and community.",
          ],
          [
            "poster",
            "Poster",
            "An expressive centered composition for festivals, launches and celebrations.",
          ],
          [
            "minimal",
            "Minimal",
            "Quiet spacing and focused content for workshops and professional gatherings.",
          ],
        ].map(([id, name, description]) => (
          <article
            className={`ws-event-card ws-template ws-template-${id}`}
            key={id}
          >
            <div className="ws-template-art" aria-hidden="true">
              <small>EVENTRA / {name.toUpperCase()}</small>
              <b>
                Make
                <br />a moment.
              </b>
              <span>YOU’RE INVITED ↗</span>
            </div>
            <div>
              <h2>{name}</h2>
              <p>{description}</p>
              <Link href={`/templates/${id}`}>Preview template ↗</Link>
              <Link className="ws-create" href={`/events/new?template=${id}`}>
                Use {name}
              </Link>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
