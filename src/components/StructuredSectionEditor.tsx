"use client";

import { useEffect, useRef, useState } from "react";
import UploadProgress from "@/components/UploadProgress";
import { uploadImageFile } from "@/lib/upload-image";
import Image from "next/image";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2, Upload } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { usePrefersReducedMotion as useReducedMotion } from "@/lib/use-prefers-reduced-motion";
import VideoEmbed from "@/components/VideoEmbed";
import {
  inferSectionKind,
  parseVideoUrl,
  sectionFields,
  type LandingSectionItem,
  type StructuredLandingSection,
} from "@/lib/landing-sections";

export default function StructuredSectionEditor({
  sectionName,
  value,
  onChange,
}: {
  sectionName: string;
  value?: StructuredLandingSection;
  onChange: (value: StructuredLandingSection) => void;
}) {
  const inferredKind = inferSectionKind(sectionName);
  const prefersReducedMotion = useReducedMotion();
  const kind = value?.kind ?? inferredKind;
  const [uploading, setUploading] = useState("");
  const [progress, setProgress] = useState(0);
  const uploadController = useRef<AbortController | null>(null);
  useEffect(() => () => uploadController.current?.abort(), []);
  const [error, setError] = useState("");
  if (!kind) return null;
  const section: StructuredLandingSection = value ?? {
    kind,
    items: [],
    alignment: "left",
    background: "default",
    spacing: "comfortable",
    galleryLayout: "masonry",
    visible: true,
  };
  const fields = sectionFields[kind];
  const maxItems = kind === "video" ? 1 : 30;
  const update = (patch: Partial<StructuredLandingSection>) => onChange({ ...section, ...patch });
  const updateItem = (id: string, key: keyof LandingSectionItem, fieldValue: string) =>
    update({ items: section.items.map((item) => item.id === id ? { ...item, [key]: fieldValue } : item) });
  const add = () => {
    if (section.items.length >= maxItems) return;
    const blank = Object.fromEntries(fields.map(({ key }) => [key, ""])) as Partial<LandingSectionItem>;
    update({ items: [...section.items, { id: crypto.randomUUID(), ...blank }] });
  };
  const duplicate = (item: LandingSectionItem) => {
    if (section.items.length >= maxItems) return;
    const index = section.items.findIndex((value) => value.id === item.id);
    const copy = { ...item, id: crypto.randomUUID() };
    const items = [...section.items];
    items.splice(index + 1, 0, copy);
    update({ items });
  };
  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= section.items.length) return;
    const items = [...section.items];
    [items[index], items[target]] = [items[target], items[index]];
    update({ items });
  };
  async function uploadImage(item: LandingSectionItem, key: keyof LandingSectionItem, file?: File) {
    if (!file) return;
    const uploadKey = `${item.id}:${String(key)}`;
    setUploading(uploadKey);
    setProgress(0);
    setError("");
    const controller = new AbortController();
    uploadController.current = controller;
    try {
      const url = await uploadImageFile(file, setProgress, controller.signal);
      updateItem(item.id, key, url);
    } catch (caught) {
      if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : "Image upload failed.");
    } finally {
      uploadController.current = null;
      setUploading("");
    }
  }

  return (
    <section className="structured-section-editor" aria-label={`${kind} section content`}>
      <div className="builder-inspector-divider" />
      <div className="builder-panel-heading structured-editor-heading">
        <div><span className="builder-eyebrow">STRUCTURED CONTENT</span><h3>{kind === "faqs" ? "Questions" : kind}</h3></div>
        <button className="builder-quiet-action" type="button" onClick={add} disabled={section.items.length >= maxItems}><Plus size={13} /> {kind === "gallery" ? "Add image" : kind === "video" ? "Add video" : "Add item"}</button>
      </div>
      <div className="structured-section-controls">
        <label className="builder-label">Alignment<select className="builder-control" value={section.alignment} onChange={(event) => update({ alignment: event.target.value as StructuredLandingSection["alignment"] })}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
        <label className="builder-label">Background<select className="builder-control" value={section.background} onChange={(event) => update({ background: event.target.value as StructuredLandingSection["background"] })}><option value="default">Theme default</option><option value="dark">Obsidian</option><option value="light">Paper</option><option value="accent">Event accent</option></select></label>
        <label className="builder-label">Spacing<select className="builder-control" value={section.spacing} onChange={(event) => update({ spacing: event.target.value as StructuredLandingSection["spacing"] })}><option value="compact">Compact</option><option value="comfortable">Comfortable</option><option value="spacious">Spacious</option></select></label>
        {kind === "gallery" && <label className="builder-label">Gallery layout<select className="builder-control" value={section.galleryLayout} onChange={(event) => update({ galleryLayout: event.target.value as StructuredLandingSection["galleryLayout"] })}><option value="masonry">Editorial masonry</option><option value="grid">Even grid</option><option value="filmstrip">Horizontal filmstrip</option></select></label>}
        <label className="structured-visible"><input type="checkbox" checked={section.visible} onChange={(event) => update({ visible: event.target.checked })} /> Show this section</label>
      </div>
      <AnimatePresence initial={false}>
      {section.items.map((item, index) => (
        <motion.fieldset
          className="structured-item"
          key={item.id}
          layout={prefersReducedMotion ? false : "position"}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8, scale: 0.99 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <legend>{String(index + 1).padStart(2, "0")} / {fields[0].label}</legend>
          <div className="structured-item-controls">
            <button className="builder-icon-button" type="button" aria-label={`Move item ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={14} /></button>
            <button className="builder-icon-button" type="button" aria-label={`Move item ${index + 1} down`} disabled={index === section.items.length - 1} onClick={() => move(index, 1)}><ArrowDown size={14} /></button>
            <button className="builder-icon-button" type="button" aria-label={`Duplicate item ${index + 1}`} onClick={() => duplicate(item)} disabled={section.items.length >= maxItems}><Copy size={14} /></button>
            <button className="builder-icon-button" type="button" aria-label={`Remove item ${index + 1}`} onClick={() => update({ items: section.items.filter(({ id }) => id !== item.id) })}><Trash2 size={14} /></button>
          </div>
          <div className="structured-item-fields">
            {fields.map((field) => (
              <label className="builder-label" key={field.key}>
                {field.label}
                {field.multiline ? (
                  <textarea className="builder-control builder-control-area" value={item[field.key] ?? ""} maxLength={field.key === "biography" || field.key === "answer" || field.key === "description" ? 2000 : 500} onChange={(event) => updateItem(item.id, field.key, event.target.value)} />
                ) : (
                  <input className="builder-control" type={field.key === "email" ? "email" : ["socialUrl", "website", "mapUrl", "videoUrl"].includes(field.key) ? "url" : "text"} value={item[field.key] ?? ""} maxLength={field.key === "socialUrl" || field.key === "website" || field.key === "mapUrl" || field.key === "videoUrl" || field.media ? 1000 : 240} onChange={(event) => updateItem(item.id, field.key, event.target.value)} />
                )}
                {field.media && <span className="structured-media-upload"><Upload size={12} /><span>{uploading === `${item.id}:${String(field.key)}` ? "Uploading…" : "Upload image"}</span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label={`Upload ${field.label.toLowerCase()}`} disabled={Boolean(uploading)} onChange={(event) => { void uploadImage(item, field.key, event.target.files?.[0]); event.currentTarget.value = ""; }} /></span>}
              </label>
            ))}
          </div>
          {kind === "gallery" && item.imageUrl && <Image unoptimized loading="lazy" width={720} height={440} src={item.imageUrl} alt="" className="structured-image-preview" />}
          {kind === "video" && item.videoUrl && !parseVideoUrl(item.videoUrl) && <p className="error" role="alert">Use a secure YouTube or Vimeo video URL.</p>}
          {kind === "video" && item.videoUrl && parseVideoUrl(item.videoUrl) && <VideoEmbed videoUrl={item.videoUrl} title={item.caption || "Promotional video"} thumbnailUrl={item.imageUrl} />}
        </motion.fieldset>
      ))}
      </AnimatePresence>
      {!section.items.length && <p className="builder-empty">Add structured details; they’ll update in the preview as you edit.</p>}
      {uploading && <UploadProgress percent={progress} label="Section image upload progress" />}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
