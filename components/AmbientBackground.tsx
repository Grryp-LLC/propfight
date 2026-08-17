"use client";

import { useEffect, useState } from "react";

/**
 * Full-bleed ambient nature background for hero sections.
 *
 * Plays /media/ambient/nature-loop.mp4 on repeat (muted, inline) when the
 * file exists — drop any calming loop there: waves, forest, mountains, a
 * river. Until a video is present (or when the visitor prefers reduced
 * motion) it falls back to a softly drifting layered-wave illustration, so
 * the hero always has depth.
 *
 * A light scrim sits on top so headline text stays readable either way.
 */
export default function AmbientBackground() {
  const [videoOk, setVideoOk] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const showVideo = !reducedMotion && !videoFailed;

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
      {/* Sky gradient base */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #eef4fc 0%, #f6f9fd 45%, #f9f9f7 100%)",
        }}
      />

      {/* Drifting wave layers (fallback scenery; hidden once video plays) */}
      {!videoOk && (
        <div
          className={`absolute inset-x-0 bottom-0 h-[55%] ${reducedMotion ? "" : "pf-waves-animated"}`}
        >
          <svg
            className="absolute bottom-0 w-[200%] h-full pf-wave pf-wave-1"
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
          >
            <path
              fill="#cde2fb"
              fillOpacity="0.55"
              d="M0,192L60,197.3C120,203,240,213,360,197.3C480,181,600,139,720,138.7C840,139,960,181,1080,192C1200,203,1320,181,1440,170.7L1440,320L0,320Z"
            />
          </svg>
          <svg
            className="absolute bottom-0 w-[200%] h-[80%] pf-wave pf-wave-2"
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
          >
            <path
              fill="#9ec5f4"
              fillOpacity="0.4"
              d="M0,224L80,213.3C160,203,320,181,480,186.7C640,192,800,224,960,229.3C1120,235,1280,213,1440,197.3L1440,320L0,320Z"
            />
          </svg>
          <svg
            className="absolute bottom-0 w-[200%] h-[55%] pf-wave pf-wave-3"
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
          >
            <path
              fill="#2a78d6"
              fillOpacity="0.18"
              d="M0,256L120,250.7C240,245,480,235,720,240C960,245,1200,267,1440,261.3L1440,320L0,320Z"
            />
          </svg>
        </div>
      )}

      {/* Nature loop video (activates when the asset exists) */}
      {showVideo && (
        <video
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-1000"
          style={{ opacity: videoOk ? 1 : 0 }}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onCanPlay={() => setVideoOk(true)}
          onError={() => setVideoFailed(true)}
        >
          <source src="/media/ambient/nature-loop.webm" type="video/webm" />
          <source src="/media/ambient/nature-loop.mp4" type="video/mp4" />
        </video>
      )}

      {/* Legibility scrim */}
      <div
        className="absolute inset-0"
        style={{
          background: videoOk
            ? "linear-gradient(180deg, rgba(252,252,251,0.82) 0%, rgba(252,252,251,0.65) 55%, rgba(249,249,247,0.92) 100%)"
            : "linear-gradient(180deg, rgba(252,252,251,0) 0%, rgba(249,249,247,0) 70%, rgba(249,249,247,0.85) 100%)",
        }}
      />
    </div>
  );
}
