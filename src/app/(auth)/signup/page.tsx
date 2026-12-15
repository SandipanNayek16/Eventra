"use client";
import Link from "@/components/AppLink";
import { FormEvent, useState } from "react";
import { useRouteNavigation } from "@/components/CreativeRouteTransition";
import EventraMark from "@/components/EventraMark";
import { AuthAtmosphere } from "@/components/CreativeEffects";
import { motion } from "motion/react";
import { useCreativeMotion, useHydrated } from "@/components/CreativeEffects";
export default function Signup() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const navigate = useRouteNavigation();
  const reduceMotion = !useCreativeMotion();
  const hydrated = useHydrated();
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
      <section className="auth-visual">
        <AuthAtmosphere variant="ferrofluid" />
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
      </section>
      <section className="auth-panel">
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
          <motion.button className="button-primary" disabled={busy || !hydrated} aria-busy={busy} whileTap={reduceMotion || busy ? undefined : { scale: 0.985 }}>
            {busy ? "Creating workspace…" : "Create workspace"}
          </motion.button>
        </form>
        <div className="auth-foot">
          Already have an account? <Link href="/login">Sign in</Link>
        </div>
      </section>
    </main>
  );
}
