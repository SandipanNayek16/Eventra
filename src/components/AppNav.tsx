"use client";
import Link from "@/components/AppLink";
import { useRouter } from "next/navigation";
import EventraMark from "@/components/EventraMark";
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
        <EventraMark /> eventra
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
