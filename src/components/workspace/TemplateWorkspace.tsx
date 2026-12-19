"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useState } from "react";
import Link from "@/components/AppLink";
import { useCreativeMotion } from "@/components/CreativeEffects";
import { useWorkspacePreferences } from "./preferences";
import { eventTemplateIds, eventTemplatePresets, type EventTemplateId } from "@/lib/event-template-presets";

const ScrollStack = dynamic(() => import("@/components/react-bits/ScrollStack"), { ssr: false });
const ScrollStackItem = dynamic(() => import("@/components/react-bits/ScrollStack").then((module) => module.ScrollStackItem), { ssr: false });

function TemplateCard({ id }: { id: EventTemplateId }) {
  const { name, audience, description } = eventTemplatePresets[id];
  return <article className={`ws-event-card ws-template ws-template-${id}`}>
    <div className="ws-template-art" data-template-art={id} aria-hidden="true">
      <Image src={`/templates/${id}.webp`} alt="" width={720} height={405}
        sizes="(max-width: 680px) 100vw, 360px" />
    </div>
    <div>
      <h2>{name}</h2>
      <span className="ws-template-audience">{audience}</span>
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
          {eventTemplateIds.map((id) => <ScrollStackItem key={id}>
            <TemplateCard id={id} />
          </ScrollStackItem>)}
        </ScrollStack>
      : <div className="ws-event-grid">
          {eventTemplateIds.map((id) => <TemplateCard key={id} id={id} />)}
        </div>}
  </main>;
}
