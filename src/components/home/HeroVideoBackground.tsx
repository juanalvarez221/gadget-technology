"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "framer-motion";

gsap.registerPlugin(useGSAP);

const HERO_VIDEO_MP4 = "/videos/hero-banner.mp4";
const HERO_VIDEO_MOV = "/videos/hero-banner.mov";
const HERO_VIDEO_POSTER = "/videos/hero-banner-poster.jpg";
const LOOP_EPSILON = 0.08;

export function HeroVideoBackground() {
  const reduceMotion = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [useMovFallback, setUseMovFallback] = useState(false);

  useGSAP(
    () => {
      const stage = stageRef.current;
      if (!stage || reduceMotion) return;
      gsap.fromTo(
        stage,
        { scale: 1 },
        {
          scale: 1.055,
          duration: 22,
          ease: "none",
          yoyo: true,
          repeat: -1,
        }
      );
    },
    { scope: stageRef, dependencies: [reduceMotion] }
  );

  const tryPlay = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;

    try {
      await video.play();
    } catch {
      /* autoplay bloqueado. poster sigue visible */
    }
  }, []);

  useEffect(() => {
    if (reduceMotion) return;

    const video = videoRef.current;
    if (!video) return;

    const keepLoopSmooth = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      if (video.duration - video.currentTime <= LOOP_EPSILON) {
        video.currentTime = 0.001;
      }
    };

    const restartLoop = () => {
      video.currentTime = 0.001;
      void tryPlay();
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void tryPlay();
      }
    };

    video.addEventListener("timeupdate", keepLoopSmooth);
    video.addEventListener("ended", restartLoop);
    video.addEventListener("canplay", tryPlay);
    document.addEventListener("visibilitychange", onVisibility);

    void tryPlay();

    return () => {
      video.removeEventListener("timeupdate", keepLoopSmooth);
      video.removeEventListener("ended", restartLoop);
      video.removeEventListener("canplay", tryPlay);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reduceMotion, tryPlay, useMovFallback]);

  if (reduceMotion) {
    return (
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_80%_70%_at_50%_20%,rgba(255,120,0,0.12)_0%,transparent_55%),linear-gradient(180deg,#121214_0%,#080809_100%)]"
        aria-hidden
      />
    );
  }

  const videoSrc = useMovFallback ? HERO_VIDEO_MOV : HERO_VIDEO_MP4;
  const videoType = useMovFallback ? "video/quicktime" : "video/mp4";

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
      <div
        ref={stageRef}
        className="absolute inset-0 origin-center will-change-transform"
      >
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${HERO_VIDEO_POSTER})` }}
        />

        <video
          key={videoSrc}
          ref={videoRef}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster={HERO_VIDEO_POSTER}
          disablePictureInPicture
          controls={false}
          className="absolute inset-0 h-full w-full object-cover object-center [transform:translateZ(0)]"
          onError={() => {
            if (!useMovFallback) {
              setUseMovFallback(true);
            }
          }}
        >
          <source src={videoSrc} type={videoType} />
        </video>
      </div>

      <div className="absolute inset-0 bg-gradient-to-r from-gt-bg/85 via-gt-bg/35 to-gt-bg/5" />
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-gt-bg/50 via-gt-bg/15 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-gt-bg/45 via-transparent to-transparent" />
      <div
        className="absolute inset-0 opacity-[0.1]"
        style={{
          background:
            "radial-gradient(ellipse 70% 50% at 50% 0%, rgba(255,120,0,0.9) 0%, transparent 70%)",
        }}
      />
    </div>
  );
}
