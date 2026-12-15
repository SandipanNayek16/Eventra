"use client";
import { useId } from "react";

const palettes: Record<string, [string, string, string]> = {
  technology: ["#10213b", "#78d7ff", "#8274ff"],
  music: ["#331931", "#ff86be", "#ffb36e"],
  business: ["#172d26", "#b8ed88", "#64b6a1"],
  education: ["#292345", "#a7a1ff", "#f1beef"],
  culture: ["#40251d", "#ffad73", "#f26861"],
  design: ["#31202c", "#ff8a89", "#dfb3ff"],
  sports: ["#17303b", "#8cf0ce", "#d4ff70"],
};
export default function EventPoster({ id, category, name }: { id: string; category: string; name: string }) {
  const unique = useId().replace(/[^a-zA-Z0-9]/g, "");
  const seed = Array.from(id).reduce((n, char) => (n * 31 + char.charCodeAt(0)) >>> 0, 7);
  const [base, accent, second] = palettes[category.toLowerCase()] ?? ["#20302a", "#c4ff70", "#779581"];
  const turn = (seed % 35) - 17;
  return <svg className="ws-poster" viewBox="0 0 360 190" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id={unique + "bg"} x2="1" y2="1"><stop stopColor={base}/><stop offset="1" stopColor="#0b1112"/></linearGradient>
      <pattern id={unique + "grid"} width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0V12" fill="none" stroke={accent} strokeOpacity=".2" strokeWidth=".7"/></pattern>
      <linearGradient id={unique + "foil"} x2="1" y2="1"><stop stopColor={accent}/><stop offset="1" stopColor={second}/></linearGradient>
    </defs>
    <rect width="360" height="190" fill={`url(#${unique}bg)`}/>
    <rect width="360" height="190" fill={`url(#${unique}grid)`}/>
    <g transform={`translate(245 96) rotate(${turn})`} fill="none" stroke={`url(#${unique}foil)`} strokeWidth="2">
      {Array.from({length: 12}, (_, i) => <ellipse key={i} rx={22 + i * 5} ry={55 - i * 2}
        transform={`rotate(${i * (seed % 2 ? 9 : -9)})`} opacity={.48 + i * .04}/>)}
    </g>
    <path d="M14 14H70M14 176H346" stroke={accent} strokeOpacity=".7"/>
    <g fill={accent} fontFamily="Arial, sans-serif" fontWeight="700">
      <text x="14" y="30" fontSize="9" letterSpacing="2">EVENTRA / {String(seed % 100).padStart(2, "0")}</text>
      <text x="14" y="145" fontSize="12" letterSpacing="2">{category.slice(0, 20).toUpperCase()}</text>
      <text x="14" y="164" fontSize="9" fill="#eef5eb">{name.length > 22 ? name.slice(0, 21) + "…" : name}</text>
    </g>
  </svg>;
}
