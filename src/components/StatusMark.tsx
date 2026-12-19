export default function StatusMark({ state = "pending" }: { state?: "idle" | "pending" | "success" | "error" }) {
  return <svg className={`status-mark status-${state}`} viewBox="0 0 24 24" aria-hidden="true">
    {state === "success"
      ? <path d="M5 12l5 5L19 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      : state === "error" ? <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      : state === "idle" ? <circle cx="12" cy="12" r="3" fill="currentColor" />
      : Array.from({ length: 9 }, (_, i) => <rect key={i} x={3 + (i % 3) * 7}
          y={3 + Math.floor(i / 3) * 7} width="4" height="4" rx="1"
          fill="currentColor" style={{ animationDelay: `${i * 45}ms` }} />)}
  </svg>;
}
