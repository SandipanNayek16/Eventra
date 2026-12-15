import { useId } from "react";

const colors = ["#c4ff70", "#81c9ef", "#c8a2ff", "#ffae81", "#779581", "#f2d17b"];
export default function DistributionRing({ items, label }: {
  items: Array<{ label: string; value: number }>; label: string;
}) {
  const id = useId().replace(/:/g, "");
  const total = items.reduce((sum, item) => sum + item.value, 0);
  let offset = 0;
  const segments = items.map((item, index) => {
    const start = offset;
    offset += total ? item.value / total * 100 : 0;
    return `${colors[index % colors.length]} ${start}% ${offset}%`;
  });
  return <figure className="ws-distribution" aria-labelledby={id}>
    <div className="ws-distribution-ring" aria-hidden="true" style={{ background: total ? `conic-gradient(${segments.join(",")})` : "var(--ws-line, #555)" }}>
      <span>{total.toLocaleString()}</span>
    </div>
    <figcaption id={id}>{label}</figcaption>
    <ul>{items.map((item, index) => <li key={item.label}><i style={{ background: colors[index % colors.length] }} />{item.label}<b>{item.value.toLocaleString()}</b></li>)}</ul>
  </figure>;
}
