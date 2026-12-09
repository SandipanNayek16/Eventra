"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
export default function AppNav({ name }: { name?: string }) {
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }
  return (
    <header className="app-nav">
      <Link href="/dashboard" className="brand">
        <span className="brand-mark">e</span> eventra
        <span className="lime">.</span>
      </Link>
      <div className="app-nav-right">
        <Link href="/dashboard">Overview</Link>
        <Link href="/organization/settings">Organization</Link>
        {name && <span className="app-nav-org" title={name}>{name}</span>}
        <button onClick={logout}>Sign out</button>
      </div>
    </header>
  );
}
