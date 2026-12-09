"use client";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
export default function Signup() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const router = useRouter();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: f.get("name"),
        email: f.get("email"),
        phone: f.get("phone"),
        password: f.get("password"),
        description: f.get("description"),
        logoUrl: f.get("logoUrl"),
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
          <span className="brand-mark">e</span> eventra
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
            <label htmlFor="logoUrl">
              Organization logo URL <span className="help">Optional</span>
            </label>
            <input
              id="logoUrl"
              name="logoUrl"
              type="url"
              placeholder="https://..."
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
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <button className="button-primary" disabled={busy} aria-busy={busy}>
            {busy ? "Creating workspace…" : "Create workspace"}
          </button>
        </form>
        <div className="auth-foot">
          Already have an account? <Link href="/login">Sign in</Link>
        </div>
      </section>
    </main>
  );
}
