export default function StatusMark({ state = "pending" }: { state?: "pending" | "success" }) {
  return <svg className={`status-mark status-${state}`} viewBox="0 0 24 24" aria-hidden="true">
    {state === "success"
      ? <path d="M5 12l5 5L19 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      : Array.from({ length: 9 }, (_, i) => <rect key={i} x={3 + (i % 3) * 7}
          y={3 + Math.floor(i / 3) * 7} width="4" height="4" rx="1"
          fill="currentColor" style={{ animationDelay: `${i * 45}ms` }} />)}
  </svg>;
}
