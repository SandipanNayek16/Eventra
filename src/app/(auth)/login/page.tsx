"use client";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import EventraMark from "@/components/EventraMark";
export default function Login() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.get("email"),
        password: form.get("password"),
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }
  return (
    <main className="auth-page">
      <section className="auth-visual">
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
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <button className="button-primary" disabled={busy} aria-busy={busy}>
            {busy ? "Signing in…" : "Sign in to Eventra"}
          </button>
        </form>
        <div className="auth-foot">
          New to Eventra? <Link href="/signup">Create an account</Link>
        </div>
      </section>
    </main>
  );
}
