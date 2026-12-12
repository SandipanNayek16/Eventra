"use client";
import Link from "@/components/AppLink";
import { FormEvent, useState } from "react";
import { useRouteNavigation } from "@/components/CreativeRouteTransition";
import EventraMark from "@/components/EventraMark";
import { motion, useReducedMotion } from "motion/react";
export default function Login() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const navigate = useRouteNavigation();
  const reduceMotion = useReducedMotion();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        signal: AbortSignal.timeout(30_000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Please check your details and try again.");
        return;
      }
      navigate("/dashboard", { refresh: true });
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
          Every good thing
          <br />
          starts with a gathering.
        </h2>
        <span className="mono">EXPERIENCES START HERE.</span>
      </motion.section>
      <motion.section
        className="auth-panel"
        initial={reduceMotion ? false : { opacity: 0, clipPath: "inset(0 0 0 12%)" }}
        animate={{ opacity: 1, clipPath: "inset(0 0 0 0%)" }}
        transition={{ duration: reduceMotion ? 0 : 0.48, delay: reduceMotion ? 0 : 0.12, ease: "easeOut" }}
      >
        <h1>Welcome back.</h1>
        <p>Sign in to your organization workspace.</p>
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="email">Work email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@organization.com"
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>
          {error && (
            <motion.div className="error" role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
              {error}
            </motion.div>
          )}
          <motion.button className="button-primary" disabled={busy} aria-busy={busy} whileTap={reduceMotion || busy ? undefined : { scale: 0.985 }}>
            {busy ? "Signing in…" : "Sign in to Eventra"}
          </motion.button>
        </form>
        <div className="auth-foot">
          New to Eventra? <Link href="/signup">Create an account</Link>
        </div>
      </motion.section>
    </main>
  );
}
