"use client";

import Image from "next/image";
import { useState } from "react";
import { Play } from "lucide-react";
import { parseVideoUrl } from "@/lib/landing-sections";

export default function VideoEmbed({
  videoUrl,
  title,
  thumbnailUrl,
}: {
  videoUrl: string;
  title: string;
  thumbnailUrl?: string;
}) {
  const source = parseVideoUrl(videoUrl);
  const [playing, setPlaying] = useState(false);
  if (!source) return <p className="event-video-unavailable">This video link is unavailable.</p>;

  if (playing) return (
    <div className="event-video-frame">
      <iframe
        src={source.embedUrl}
        title={title}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allow="encrypted-media; picture-in-picture; web-share"
        allowFullScreen
      />
    </div>
  );

  return (
    <button
      className="event-video-poster"
      type="button"
      aria-label={`Play ${title || "event video"}`}
      onClick={() => setPlaying(true)}
    >
      {thumbnailUrl
        ? <Image unoptimized loading="lazy" fill sizes="(max-width: 760px) 90vw, 60vw" src={thumbnailUrl} alt="" />
        : <span className="event-video-placeholder" aria-hidden="true" />}
      <span className="event-video-play"><Play size={19} fill="currentColor" /></span>
      <span className="event-video-poster-label">PLAY FILM</span>
    </button>
  );
}
