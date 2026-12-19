"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "@/components/AppLink";
import EventraMark from "@/components/EventraMark";
import {
  LayoutDashboard,
  Ticket,
  CalendarDays,
  BarChart3,
  Settings,
  Menu,
  PanelLeftClose,
  Search,
  Plus,
  LogOut,
  Users,
  Palette,
  Layers,
  CircleHelp,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { WorkspacePreferences, WorkspaceOrganization, type NoticeKind } from "./preferences";
import StatusMark from "@/components/StatusMark";

const destinations = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "My events", href: "/events", icon: Ticket },
  { label: "Calendar", href: "/calendar", icon: CalendarDays },
  { label: "Attendees", href: "/attendees", icon: Users },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Templates", href: "/templates", icon: Layers },
  { label: "Organization", href: "/organization/settings", icon: Settings },
  { label: "Appearance", href: "/appearance", icon: Palette },
  { label: "Help", href: "/help", icon: CircleHelp },
];
type EventResult = { id: string; name: string };
export default function WorkspaceShell({
  children,
  organization,
  initialTheme,
  initialCollapsed,
  initialMotion,
}: {
  children: React.ReactNode;
  organization: { id: string; name: string; logoUrl: string | null };
  initialTheme: "dark" | "light" | "system";
  initialCollapsed: boolean;
  initialMotion: "full" | "subtle" | "reduced";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const reduced = usePrefersReducedMotion();
  const [theme, setTheme] = useState(initialTheme);
  const [motionPreference, setMotionPreference] = useState(initialMotion);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [query, setQuery] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [results, setResults] = useState<EventResult[]>([]);
  const [searchError, setSearchError] = useState("");
  const [notice, setNotice] = useState<{ message: string; kind: NoticeKind } | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const palette = useRef<HTMLDialogElement>(null);
  const mobile = useRef<HTMLDialogElement>(null);
  function openPalette() {
    if (!palette.current?.open) palette.current?.showModal();
    setPaletteOpen(true);
    palette.current?.querySelector("input")?.focus();
  }
  useEffect(() => {
    const preferences = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          theme?: typeof theme;
          motion?: typeof motionPreference;
          collapsed?: boolean;
        }>
      ).detail;
      if (detail.theme) setTheme(detail.theme);
      if (detail.motion) setMotionPreference(detail.motion);
      if (typeof detail.collapsed === "boolean") setCollapsed(detail.collapsed);
    };
    window.addEventListener("eventra-workspace-preference", preferences);
    return () =>
      window.removeEventListener("eventra-workspace-preference", preferences);
  }, []);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const notify = (event: Event) => {
      const detail = (event as CustomEvent<string | { message: string; kind: NoticeKind }>).detail;
      const next = typeof detail === "string" ? { message: detail, kind: "info" as const } : detail;
      setNotice(next);
      clearTimeout(timer);
      if (next.kind !== "error") timer = setTimeout(() => setNotice(null), 5000);
    };
    window.addEventListener("eventra-workspace-notice", notify);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("eventra-workspace-notice", notify);
    };
  }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!palette.current?.open) palette.current?.showModal();
        setPaletteOpen(true);
        palette.current?.querySelector("input")?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (!paletteOpen) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearchLoading(true);
      void fetch(
        `/api/workspace/events?q=${encodeURIComponent(query)}&limit=12`,
        { signal: controller.signal },
      )
        .then(async (response) => {
          if (!response.ok) throw new Error();
          return response.json();
        })
        .then((data) => {
          if (!controller.signal.aborted) {
            setResults(data.events);
            setSearchError("");
          }
        })
        .catch(() => {
          if (!controller.signal.aborted)
            setSearchError("Search is unavailable. Try again.");
        }).finally(() => { if (!controller.signal.aborted) setSearchLoading(false); });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, paletteOpen]);
  const remember = (key: string, value: string) => {
    document.cookie = `${key}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
  };
  const links = (
    <nav aria-label="Workspace">
      {destinations.map(({ label, href, icon: Icon }) => {
        const active =
          pathname === href ||
          (href === "/events" && pathname.startsWith("/events/"));
        return (
          <Link
            key={href}
            href={href}
            data-tooltip={collapsed ? label : undefined}
            aria-label={label}
            aria-current={active ? "page" : undefined}
            onClick={() => mobile.current?.close()}
          >
            <Icon size={19} />
            <span>{label}</span>
            {active && (
              <motion.i
                className="ws-active"
                layoutId="workspace-active"
                transition={{
                  duration: reduced || motionPreference === "reduced" ? 0 : 0.2,
                }}
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
  async function logout() {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (response.ok) {
      router.push("/login");
      router.refresh();
    }
  }
  return (
    <WorkspaceOrganization.Provider value={organization}>
      <WorkspacePreferences.Provider
        value={{
          theme,
          motion: reduced ? "reduced" : motionPreference,
          collapsed,
        }}
      >
        <div
          className={`ws-shell ${collapsed ? "ws-collapsed" : ""}`}
          data-theme={theme}
          data-motion={reduced ? "reduced" : motionPreference}
        >
          <aside className="ws-sidebar">
            <Link
              className="ws-brand"
              href="/dashboard"
              aria-label="Eventra overview"
            >
              <EventraMark />
              <span>eventra.</span>
            </Link>
            <button
              className="ws-collapse"
              onClick={() => {
                setCollapsed(!collapsed);
                remember("eventra-workspace-collapsed", String(!collapsed));
              }}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <PanelLeftClose size={18} />
            </button>
            {links}
            <div className="ws-profile">
              <b title={organization.name}>
                {organization.logoUrl && (
                  <span
                    className="ws-profile-logo"
                    role="img"
                    aria-label="Organization logo"
                    style={{
                      backgroundImage: `url("${organization.logoUrl}")`,
                    }}
                  />
                )}
                {collapsed ? organization.name.slice(0, 1) : organization.name}
              </b>
              <span>Organization workspace</span>
            </div>
          </aside>
          <div className="ws-body">
            <header className="ws-toolbar">
              <button
                className="ws-mobile-button"
                aria-label="Open workspace menu"
                onClick={() => mobile.current?.showModal()}
              >
                <Menu size={20} />
              </button>
              <span className="ws-breadcrumb">
                {pathname.startsWith("/events/") ? <><Link href="/events">My events</Link> / {pathname.endsWith("/analytics") ? "Analytics" : pathname.endsWith("/participants") ? "Participants" : pathname.endsWith("/new") ? "Create event" : "Event workspace"}</> :
                  destinations.find((item) => item.href === pathname)?.label ?? "Workspace"}
              </span>
              <button
                aria-label="Search workspace"
                title="Search workspace (Ctrl+K)"
                onClick={openPalette}
              >
                <Search size={17} />
                <span>Search workspace</span>
              </button>
              <Link
                href="/events/new"
                className="ws-create"
                aria-label="Create event"
              >
                <Plus size={17} />
                <span>Create event</span>
              </Link>
              <details className="ws-profile-menu">
                <summary aria-label="Organization menu">
                  {organization.name.slice(0, 1)}
                </summary>
                <div>
                  <b>{organization.name}</b>
                  <label>
                    Appearance
                    <select
                      value={theme}
                      onChange={(event) => {
                        const value = event.target.value as typeof theme;
                        setTheme(value);
                        remember("eventra-workspace-theme", value);
                      }}
                    >
                      <option value="dark">Dark</option>
                      <option value="light">Light</option>
                      <option value="system">System</option>
                    </select>
                  </label>
                  <Link href="/organization/settings">
                    Organization settings
                  </Link>
                  <button onClick={logout}>
                    <LogOut size={16} />
                    Sign out
                  </button>
                </div>
              </details>
            </header>
            <div className="ws-route-content" key={pathname}>
              {children}
            </div>
          </div>
          <dialog
            ref={mobile}
            className="ws-mobile-dialog"
            aria-label="Workspace navigation"
          >
            <button
              onClick={() => mobile.current?.close()}
              aria-label="Close workspace menu"
            >
              Close
            </button>
            {links}
          </dialog>
          <dialog
            ref={palette}
            className="ws-palette"
            aria-label="Command palette"
            onClose={() => { setPaletteOpen(false); setQuery(""); setResults([]); setSearchError(""); setSearchLoading(false); }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                const items = Array.from(
                  event.currentTarget.querySelectorAll<HTMLElement>(
                    "input, a, button",
                  ),
                );
                const index = items.indexOf(
                  document.activeElement as HTMLElement,
                );
                items[
                  (index + (event.key === "ArrowDown" ? 1 : items.length - 1)) %
                    items.length
                ]?.focus();
                event.preventDefault();
              }
            }}
          >
            <form method="dialog">
              <button aria-label="Close command palette">Close · Esc</button>
            </form>
            <label>
              Search your workspace
              <input
                value={query}
                onChange={(event) => { setResults([]); setSearchError(""); setSearchLoading(true); setQuery(event.target.value); }}
                placeholder="Search events or pages…"
              />
            </label>
            <div className="ws-search-results">
              <Link href="/events/new" onClick={() => palette.current?.close()}>
                Create event
              </Link>
              {destinations
                .filter((item) =>
                  item.label.toLowerCase().includes(query.toLowerCase()),
                )
                .map((item) => (
                  <Link
                    onClick={() => palette.current?.close()}
                    href={item.href}
                    key={item.href}
                  >
                    {item.label}
                  </Link>
                ))}
              {results.map((event) => (
                <div key={event.id}>
                  <Link
                    onClick={() => palette.current?.close()}
                    href={`/events/${event.id}`}
                  >
                    {event.name}
                  </Link>
                  <Link
                    onClick={() => palette.current?.close()}
                    href={`/events/${event.id}#event-design`}
                  >
                    Landing page builder
                  </Link>
                  <Link
                    onClick={() => palette.current?.close()}
                    href={`/events/${event.id}/participants`}
                  >
                    Participants
                  </Link>
                  <Link
                    onClick={() => palette.current?.close()}
                    href={`/events/${event.id}/analytics`}
                  >
                    Analytics
                  </Link>
                </div>
              ))}
              {searchError && <p role="alert">{searchError}</p>}
              {searchLoading && <p role="status">Searching events…</p>}
              {query && !searchLoading && !searchError && !results.length && <p>No matching events.</p>}
            </div>
          </dialog>
          <div className="ws-toast-region" aria-live={notice?.kind === "error" ? "assertive" : "polite"}>
            <AnimatePresence>
            {notice && (
              <motion.div className={`ws-toast is-${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}
                initial={reduced || motionPreference === "reduced" ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }} exit={reduced || motionPreference === "reduced" ? undefined : { opacity: 0, y: 8 }}
                transition={{ duration: reduced || motionPreference === "reduced" ? 0 : .2 }}>
                <StatusMark state={notice.kind === "success" ? "success" : notice.kind === "error" ? "error" : "idle"} />
                {notice.message}
                <button
                  aria-label="Dismiss notification"
                  onClick={() => setNotice(null)}
                >
                  ×
                </button>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </div>
      </WorkspacePreferences.Provider>
    </WorkspaceOrganization.Provider>
  );
}
