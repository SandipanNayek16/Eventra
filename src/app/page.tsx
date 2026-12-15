import GraphicsSettings from "@/components/GraphicsSettings";
import { PressureHeading } from "@/components/CreativeEffects";
import Link from "@/components/AppLink";
import MarketingCursor from "@/components/MarketingCursor";
import "./marketing.css";
import Image from "next/image";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  CirclePlay,
  Sparkles,
} from "lucide-react";
import MagneticLink from "@/components/MagneticLink";
import HeroSceneLoader from "@/components/HeroSceneLoader";
import MarketingMotion from "@/components/MarketingMotion";
import BrandOpening from "@/components/BrandOpening";
import EventraMark from "@/components/EventraMark";

const photo = "/art/concert.webp";
const photoMobile = "/art/concert-sm.webp";
const storyPhoto = "/art/story.webp";
const storyPhotoMobile = "/art/story-sm.webp";
export default function Home() {
  return (
    <main className="marketing" id="top">
      <nav className="nav">
        <Link href="/" className="brand">
          <EventraMark /> eventra
          <span className="lime">.</span>
        </Link>
        <div className="nav-links">
          <a href="#platform">Platform</a>
          <a href="#experience">Experience</a>
          <a href="#about">About</a>
        </div>
        <div className="nav-actions">
          <Link href="/login" className="nav-signin">
            Sign in
          </Link>
          <MagneticLink href="/signup" className="button button-light">
            Start creating <ArrowUpRight size={15} />
          </MagneticLink>
        </div>
      </nav>
      <div className="hero-reel">
      <section className="hero">
        <GraphicsSettings />
        <picture className="hero-image">
          <source media="(max-width: 680px)" srcSet={photoMobile} />
          <img src={photo} width={1728} height={1080} alt="" fetchPriority="high" decoding="async" crossOrigin="anonymous" />
        </picture>
        <div className="hero-vignette" />
        <HeroSceneLoader />
        <div className="hero-copy">
          <span className="eyebrow hero-eyebrow">
            <span className="eyebrow-dot" /> THE NEXT CHAPTER OF GATHERING
          </span>
          <h1 aria-label="Make it a moment.">
            <span className="hero-line"><span className="hero-line-inner">MAKE IT</span></span>
            <span className="hero-line"><span className="hero-line-inner">A <em>moment.</em></span></span>
          </h1>
          <p>
            Every great event starts with an idea. Eventra brings everything
            else together — beautifully.
          </p>
          <div className="hero-cta">
            <MagneticLink href="/signup" className="button button-lime">
              Create your event <ArrowUpRight size={16} />
            </MagneticLink>
            <a href="#experience" className="text-cta">
              <CirclePlay size={18} /> See what’s possible
            </a>
          </div>
        </div>
        <div className="hero-caption">
          <span>01 — CULTURE, IN REAL LIFE</span>
          <span>19° 04′ N / 72° 52′ E</span>
        </div>
        <div className="hero-scroll">
          <span>SCROLL TO EXPLORE</span>
          <ArrowDownRight size={14} />
        </div>
        <div className="hero-index">
          E<span>®</span>
        </div>
      </section>
      </div>
      <section className="intro" id="about" data-reveal="copy">
        <div className="section-kicker">
          <span>01 / THE PLATFORM</span>
          <span>EXPERIENCES START HERE.</span>
        </div>
        <div className="intro-grid">
          <h2>
            Less managing.
            <br />
            <em>More meaning.</em>
          </h2>
          <div>
            <p>
              From first spark to the final encore, bring every detail into
              focus. A considered toolkit for people who make things happen.
            </p>
            <Link href="/signup" className="under-link">
              Meet your new event home <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </section>
      <section className="story-section" id="experience">
        <div className="story-heading" data-reveal="line">
          <span className="section-kicker">02 / FROM FIRST SPARK TO FULL ROOM</span>
          <h2>One good idea.<br /><em>Every detail in place.</em></h2>
        </div>
        <div className="story-layout">
          <div className="story-steps">
            <article className="story-step is-active" data-story-step>
              <span className="story-number">01 / SHAPE THE FEELING</span>
              <h3>Give your event<br />a home of its own.</h3>
              <p>Make a considered page that sets the mood and gives every guest the details they need.</p>
            </article>
            <article className="story-step" data-story-step>
              <span className="story-number">02 / KEEP THE ROOM IN SYNC</span>
              <h3>Know who’s coming<br />and what’s next.</h3>
              <p>Tickets, people and event details stay together in one clear, useful view.</p>
            </article>
            <article className="story-step" data-story-step>
              <span className="story-number">03 / MAKE JOINING EASY</span>
              <h3>From first click<br />to the front door.</h3>
              <p>A simple registration and a reassuring confirmation make everyone feel expected.</p>
            </article>
          </div>
          <div className="story-stage">
            <picture className="showcase-photo" data-cursor="view">
              <source media="(max-width: 680px)" srcSet={storyPhotoMobile} />
              <img src={storyPhoto} width={1728} height={1296} alt="" loading="lazy" decoding="async" />
            </picture>
            <div className="story-frame is-active" data-story-frame>
              <div className="showcase-card">
                <div className="card-top">
                  <span className="pill"><span /> NOW OPEN</span>
                  <span>EVT / 027</span>
                </div>
                <div>
                  <span className="mono">A GATHERING FOR THE CURIOUS</span>
                  <h3>Night<br />in bloom<span className="lime">.</span></h3>
                </div>
                <div className="card-bottom">
                  <div><CalendarDays size={15} /><span>14—16 JUN<br /><small>2027 · MUMBAI</small></span></div>
                  <span className="ticket">FREE / REGISTER <ArrowUpRight size={13} /></span>
                </div>
              </div>
              <span className="story-frame-note">A PAGE THAT FEELS LIKE THE EVENT.</span>
            </div>
            <div className="story-frame story-dashboard-frame" data-story-frame>
              <div className="story-live-card">
                <span className="mono">EVENT PULSE / LIVE</span>
                <div className="story-live-count">084<span> / 120</span></div>
                <strong>Good people are finding their way.</strong>
                <div className="story-progress-track"><span /></div>
                <div className="story-live-bottom"><span>REGISTRATIONS</span><span>70% OF ROOM</span></div>
              </div>
              <span className="story-frame-note">A CLEAR VIEW OF YOUR MOMENTUM.</span>
            </div>
            <div className="story-frame story-confirm-frame" data-story-frame>
              <div className="story-confirm-card">
                <span className="story-check">✓</span>
                <span className="mono">YOU’RE ON THE LIST</span>
                <h3>See you<br /><em>there.</em></h3>
                <div className="story-confirm-rule" />
                <span className="mono">THE MIDNIGHT ASSEMBLY · ADMIT ONE</span>
              </div>
              <span className="story-frame-note">A WELCOME THAT FEELS PERSONAL.</span>
            </div>
            <div className="story-progress"><span data-story-progress /></div>
            <div className="story-index"><span>01</span><span>03</span></div>
          </div>
        </div>
      </section>
      <section className="event-collection" id="gatherings">
        <div className="event-collection-head" data-reveal="line">
          <span className="section-kicker">03 / ROOMS WORTH WALKING INTO</span>
          <div className="collection-titles">
            <h2>Different nights.</h2>
            <PressureHeading />
          </div>
          <p>From the first light on stage to the last question in the room, create a place for people to be there together.</p>
        </div>
        <div className="event-collection-story" data-horizontal-story>
          <div className="event-collection-window" data-horizontal-window>
          <div className="event-collection-grid" data-horizontal-track>
          <Link className="event-edition event-edition-main" href="/signup" data-cursor="view" aria-label="Create a live music event">
            <Image src="/art/stage.webp" alt="A live music crowd in dramatic stage light" width={1600} height={1200} loading="lazy" decoding="async" sizes="(max-width:680px) 90vw, 54vw" />
            <span className="event-edition-index">01 / LIVE CULTURE</span>
            <span className="event-edition-title">Sound<br /><em>in the open.</em></span>
            <span className="event-edition-link">MAKE A NIGHT OF IT <ArrowUpRight size={14} /></span>
          </Link>
          <Link className="event-edition event-edition-small event-edition-talk" href="/signup" data-cursor="view" aria-label="Create a gathering for ideas">
            <Image src="/art/conference.webp" alt="A contemporary conference space prepared for a gathering" width={1200} height={900} loading="lazy" decoding="async" sizes="(max-width:680px) 90vw, 54vw" />
            <span className="event-edition-index">02 / IDEAS IN PERSON</span>
            <span className="event-edition-title">A room<br />for what’s next.</span>
            <span className="event-edition-link">BRING PEOPLE TOGETHER <ArrowUpRight size={14} /></span>
          </Link>
          <Link className="event-edition event-edition-small event-edition-arts" href="/signup" data-cursor="view" aria-label="Create a cultural event">
            <Image src="/art/festival.webp" alt="A festival audience gathered beneath an open sky" width={1200} height={900} loading="lazy" decoding="async" sizes="(max-width:680px) 90vw, 54vw" />
            <span className="event-edition-index">03 / CULTURE IN MOTION</span>
            <span className="event-edition-title">Make space<br />for wonder.</span>
            <span className="event-edition-link">START WITH AN IDEA <ArrowUpRight size={14} /></span>
          </Link>
          </div>
          </div>
          <div className="event-collection-controls" aria-label="Event story controls">
            <span className="event-collection-index" data-collection-index aria-live="polite">01 / 03</span>
            <div className="event-collection-progress" role="progressbar" aria-label="Event story progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0} data-collection-progress>
              <span />
            </div>
            <div className="event-collection-buttons">
              <button type="button" data-collection-prev aria-label="Previous event story"><ArrowLeft size={17} /></button>
              <button type="button" data-collection-next aria-label="Next event story"><ArrowRight size={17} /></button>
            </div>
          </div>
        </div>
      </section>
      <section className="feature-strip" id="platform" data-reveal="stagger">
        <div className="strip-head">
          <span>03 / MADE TO MOVE WITH YOU</span>
          <span>
            ONE PLATFORM, EVERY DETAIL <ArrowUpRight size={13} />
          </span>
        </div>
        <div className="features">
          <article>
            <span>01</span>
            <Sparkles />
            <h3>Make it yours.</h3>
            <p>A no-code page builder for events with a point of view.</p>
          </article>
          <article>
            <span>02</span>
            <CalendarDays />
            <h3>Stay in rhythm.</h3>
            <p>One clear view of your tickets, people and what’s next.</p>
          </article>
          <article>
            <span>03</span>
            <ArrowUpRight />
            <h3>Welcome everyone.</h3>
            <p>An effortless sign-up, from the first click to the door.</p>
          </article>
        </div>
      </section>
      <section className="final-cta" data-reveal="finale">
        <span className="mono">THE FIRST STEP IS A SMALL ONE</span>
        <h2>
          Make room for
          <br />
          <em>something good.</em>
        </h2>
        <MagneticLink href="/signup" className="button button-lime">
          Bring your event to life <ArrowRight size={15} />
        </MagneticLink>
        <span className="cta-mark">e.</span>
      </section>
      <footer data-reveal="footer">
        <span className="footer-rule" aria-hidden="true" />
        <Link href="/" className="brand" data-footer-item>
          <EventraMark /> <span className="footer-wordmark" data-text="eventra">eventra</span>
          <span className="lime">.</span>
        </Link>
        <span className="footer-note" data-footer-item>
          Experiences start here.
          <Link href="/motion-lab" aria-label="Explore Eventra motion studies">Motion studies <ArrowUpRight size={12} aria-hidden="true" /></Link>
        </span>
        <span className="footer-copyright" data-footer-item>© 2026 EVENTRA STUDIO</span>
        <a className="footer-top" href="#top" aria-label="Back to top" data-footer-item>
          <span>Back to top</span>
          <ArrowUp size={14} strokeWidth={1.8} aria-hidden="true" />
        </a>
      </footer>
      <MarketingCursor />
      <BrandOpening />
      <MarketingMotion />
    </main>
  );
}
