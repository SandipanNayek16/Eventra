"use client";
import Link from "@/components/AppLink";
import { FormEvent, useState } from "react";
import { useRouteNavigation } from "@/components/CreativeRouteTransition";
import EventraMark from "@/components/EventraMark";
import { motion, useReducedMotion } from "motion/react";
export default function Signup() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const navigate = useRouteNavigation();
  const reduceMotion = useReducedMotion();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        signal: AbortSignal.timeout(30_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: f.get("name"),
          email: f.get("email"),
          phone: f.get("phone"),
          password: f.get("password"),
          description: f.get("description"),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Please check your details and try again.");
        return;
      }
      navigate("/organization/settings?welcome=1", { refresh: true });
    } catch {
      setError("Could not reach Eventra. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-page">
      <motion.section
        className="auth-visual"
        initial={reduceMotion ? false : { clipPath: "inset(0 100% 0 0)", opacity: 0.7 }}
        animate={{ clipPath: "inset(0 0% 0 0)", opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.8, ease: [0.76, 0, 0.24, 1] }}
      >
        <Link href="/" className="brand">
          <EventraMark /> eventra
          <span className="lime">.</span>
        </Link>
        <h2>
          Bring people
          <br />
          together, better.
        </h2>
        <span className="mono">YOUR EVENT STARTS HERE.</span>
      </motion.section>
      <motion.section
        className="auth-panel"
        initial={reduceMotion ? false : { opacity: 0, clipPath: "inset(0 0 0 12%)" }}
        animate={{ opacity: 1, clipPath: "inset(0 0 0 0%)" }}
        transition={{ duration: reduceMotion ? 0 : 0.48, delay: reduceMotion ? 0 : 0.12, ease: "easeOut" }}
      >
        <h1>Make an entrance.</h1>
        <p>Create your free organization workspace.</p>
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="name">Organization name</label>
            <input
              id="name"
              name="name"
              required
              minLength={2}
              maxLength={100}
              placeholder="Studio North"
              autoComplete="organization"
            />
          </div>
          <div className="field">
            <label htmlFor="email">Work email</label>
            <input
              id="email"
              name="email"
              type="email"
              required
              placeholder="you@organization.com"
              autoComplete="email"
            />
          </div>
          <div className="field">
            <label htmlFor="phone">Phone</label>
            <input
              id="phone"
              name="phone"
              type="tel"
              required
              minLength={7}
              maxLength={24}
              placeholder="+91 98765 43210"
              autoComplete="tel"
            />
          </div>
          <div className="field">
            <label htmlFor="description">
              What do you do? <span className="help">Optional</span>
            </label>
            <input
              id="description"
              name="description"
              maxLength={500}
              placeholder="A few words about your team"
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              minLength={10}
              maxLength={128}
              required
              autoComplete="new-password"
              placeholder="At least 10 characters"
            />
          </div>
          {error && (
            <motion.div className="error" role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
              {error}
            </motion.div>
          )}
          <motion.button className="button-primary" disabled={busy} aria-busy={busy} whileTap={reduceMotion || busy ? undefined : { scale: 0.985 }}>
            {busy ? "Creating workspace…" : "Create workspace"}
          </motion.button>
        </form>
        <div className="auth-foot">
          Already have an account? <Link href="/login">Sign in</Link>
        </div>
      </motion.section>
    </main>
  );
}
