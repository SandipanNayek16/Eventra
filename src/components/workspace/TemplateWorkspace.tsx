"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useState } from "react";
import Link from "@/components/AppLink";
import { useCreativeMotion } from "@/components/CreativeEffects";
import { useWorkspacePreferences } from "./preferences";

const ScrollStack = dynamic(() => import("@/components/react-bits/ScrollStack"), { ssr: false });
const ScrollStackItem = dynamic(() => import("@/components/react-bits/ScrollStack").then((module) => module.ScrollStackItem), { ssr: false });

const templates = [
  ["obsidian", "Obsidian", "A cinematic dark stage with lime accents for conferences and creative communities."],
  ["pulse", "Pulse", "Electric coral and oversized typography for music, festivals and live experiences."],
  ["editorial", "Editorial", "A magazine-style photo spread with warm paper tones and refined serif typography."],
  ["poster", "Poster", "Oversized uppercase type and a vivid graphic for festivals, launches and celebrations."],
  ["minimal", "Minimal", "A clean white layout with generous space and a compact date display."],
] as const;

function TemplateCard({ template }: { template: typeof templates[number] }) {
  const [id, name, description] = template;
  return <article className={`ws-event-card ws-template ws-template-${id}`}>
    <div className="ws-template-art" data-template-art={id} aria-hidden="true">
      <Image src={`/templates/${id}.webp`} alt="" width={720} height={405}
        sizes="(max-width: 680px) 100vw, 360px" />
    </div>
    <div>
      <h2>{name}</h2>
      <p>{description}</p>
      <Link href={`/templates/${id}`}>Preview template ↗</Link>
      <Link className="ws-create" href={`/events/new?template=${id}`}>Use {name}</Link>
    </div>
  </article>;
}

export default function TemplateWorkspace() {
  const creativeMotion = useCreativeMotion();
  const preferences = useWorkspacePreferences();
  const motion = creativeMotion && preferences.motion === "full";
  const [stack, setStack] = useState(false);
  return <main className="ws-page">
    <header>
      <p>THE FIRST IMPRESSION</p>
      <h1>A stage for every story.</h1>
      <p>Five working page layouts. Choose a starting point and make it yours in the builder.</p>
    </header>
    {motion && <div className="gallery-view-controls" aria-label="Template view">
      <button type="button" aria-pressed={!stack} onClick={() => setStack(false)}>Grid</button>
      <button type="button" aria-pressed={stack} onClick={() => setStack(true)}>Scroll stack</button>
    </div>}
    {motion && stack
      ? <ScrollStack className="template-scroll-stack" smoothScroll={false} itemDistance={140}
          itemStackDistance={18} stackPosition={16} holdDistance={60} dimAmount={0.08}>
          {templates.map((template) => <ScrollStackItem key={template[0]}>
            <TemplateCard template={template} />
          </ScrollStackItem>)}
        </ScrollStack>
      : <div className="ws-event-grid">
          {templates.map((template) => <TemplateCard key={template[0]} template={template} />)}
        </div>}
  </main>;
}
