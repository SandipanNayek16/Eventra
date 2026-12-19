"use client";
import PasswordField from "@/components/PasswordField";
import ActionFeedback from "@/components/ActionFeedback";
import Link from "@/components/AppLink";
import { FormEvent, useState } from "react";
import { useRouteNavigation } from "@/components/CreativeRouteTransition";
import EventraMark from "@/components/EventraMark";
import { AuthAtmosphere } from "@/components/CreativeEffects";
import { motion } from "motion/react";
import { useCreativeMotion, useHydrated } from "@/components/CreativeEffects";
export default function Login() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const navigate = useRouteNavigation();
  const reduceMotion = !useCreativeMotion();
  const hydrated = useHydrated();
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
      setSuccess(true);
      navigate("/dashboard", { refresh: true });
    } catch {
      setError("Could not reach Eventra. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-page">
      <section className="auth-visual">
        <AuthAtmosphere variant="glass" />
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
      </section>
      <section className="auth-panel">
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
          <PasswordField />
          {error && (
            <motion.div className="error" role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
              {error}
            </motion.div>
          )}
          <motion.button className="button-primary" disabled={busy || success || !hydrated} aria-busy={busy} whileTap={reduceMotion || busy ? undefined : { scale: 0.985 }}>
            <ActionFeedback state={success ? "success" : busy ? "pending" : "idle"}>
              {success ? "Signed in" : busy ? "Signing in…" : "Sign in to Eventra"}
            </ActionFeedback>
          </motion.button>
        </form>
        <div className="auth-foot">
          New to Eventra? <Link href="/signup">Create an account</Link>
        </div>
      </section>
    </main>
  );
}
