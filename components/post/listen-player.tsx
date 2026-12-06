"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { AnimatePresence, motion } from "motion/react";
import { HeadphonesIcon, Loader2Icon, PauseIcon, PlayIcon, RotateCcwIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useClientId } from "@/hooks/use-client-id";
import { errorMessage } from "@/lib/format";
import { cn } from "@/lib/utils";

const SPEEDS = [1, 1.25, 1.5, 1.75, 2, 0.75];
const fmt = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");

/** "Listen to this article": Deepgram TTS generated on first request, cached in Convex storage. */
export function ListenPlayer({
  postId, title, audioURL, audioStatus, readingMinutes,
}: { postId: Id<"posts">; title: string; audioURL: string | null; audioStatus: string | null; readingMinutes: number }) {
  const features = useQuery(api.ai.isEnabled);
  const requestAudio = useMutation(api.tts.requestAudio);
  const clientId = useClientId();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [wantPlay, setWantPlay] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [dismissed, setDismissed] = useState(false);

  // A failed generation cancels the pending request (state adjusted during render, not in an effect).
  const [prevStatus, setPrevStatus] = useState(audioStatus);
  if (prevStatus !== audioStatus) {
    setPrevStatus(audioStatus);
    if (audioStatus === "failed" && wantPlay) setWantPlay(false);
  }
  // Toast once when a generation we were waiting on fails.
  const wasFailed = useRef(audioStatus === "failed");
  useEffect(() => {
    if (audioStatus === "failed" && !wasFailed.current) toast.error("Couldn't generate audio for this post. Please try again later.");
    wasFailed.current = audioStatus === "failed";
  }, [audioStatus]);

  const generating = audioStatus === "generating" || (wantPlay && !audioURL && audioStatus !== "failed");

  if (features && !features.tts && !audioURL) return null;

  const start = async () => {
    setDismissed(false);
    if (audioURL) {
      const a = audioRef.current!;
      if (a.paused) await a.play().catch(() => {});
      else a.pause();
      return;
    }
    if (!clientId) return;
    setWantPlay(true);
    try {
      await requestAudio({ postId, clientId });
    } catch (e) {
      setWantPlay(false);
      toast.error(errorMessage(e, "Audio isn't available right now"));
    }
  };

  const cycleSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const seek = (t: number) => {
    if (audioRef.current) audioRef.current.currentTime = t;
    setTime(t);
  };

  const progress = duration ? (time / duration) * 100 : 0;
  const showMini = (playing || time > 0) && !dismissed;

  return (
    <>
      {audioURL && (
        <audio
          ref={audioRef}
          src={audioURL}
          preload="metadata"
          autoPlay={wantPlay}
          onPlay={() => { setPlaying(true); setWantPlay(false); }}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => { setDuration(e.currentTarget.duration); e.currentTarget.playbackRate = speed; }}
          onEnded={() => setPlaying(false)}
        />
      )}

      <button
        onClick={start}
        disabled={generating}
        className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full border bg-card py-1.5 pl-1.5 pr-4 text-sm font-medium shadow-xs transition-all hover:border-primary/50 hover:shadow-md disabled:cursor-wait"
      >
        <span className={cn("flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:scale-105")}>
          {generating ? <Loader2Icon className="size-4 animate-spin" /> : playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4 translate-x-px" />}
        </span>
        <span className="flex flex-col items-start leading-tight">
          <span className="flex items-center gap-1.5"><HeadphonesIcon className="size-3.5 text-primary" />{generating ? "Preparing audio…" : playing ? "Pause" : time > 0 ? "Resume listening" : "Listen to this article"}</span>
          <span className="text-xs font-normal text-muted-foreground">{duration ? `${fmt(duration - time)} left` : `~${readingMinutes + 1} min`}</span>
        </span>
        {generating && <motion.span aria-hidden className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-primary/10 to-transparent" animate={{ x: ["-100%", "300%"] }} transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }} />}
      </button>

      {/* Sticky mini-player */}
      <AnimatePresence>
        {showMini && audioURL && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl rounded-2xl border bg-card/95 p-3 shadow-xl backdrop-blur"
            role="region"
            aria-label="Audio player"
          >
            <div className="flex items-center gap-3">
              <button onClick={start} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground" aria-label={playing ? "Pause" : "Play"}>
                {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4 translate-x-px" />}
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{title}</p>
                <div className="mt-1 flex items-center gap-2 text-[11px] tabular-nums text-muted-foreground">
                  <span>{fmt(time)}</span>
                  <input
                    type="range" min={0} max={duration || 0} step={0.1} value={time}
                    onChange={(e) => seek(Number(e.target.value))}
                    aria-label="Seek"
                    className="h-1 flex-1 cursor-pointer appearance-none rounded-full accent-[var(--primary)]"
                    style={{ background: `linear-gradient(to right, var(--primary) ${progress}%, var(--muted) ${progress}%)` }}
                  />
                  <span>{fmt(duration)}</span>
                </div>
              </div>
              <button onClick={() => seek(Math.max(0, time - 15))} className="rounded-full p-2 text-muted-foreground hover:bg-accent" aria-label="Back 15 seconds"><RotateCcwIcon className="size-4" /></button>
              <button onClick={cycleSpeed} className="w-12 rounded-full px-2 py-1 text-xs font-semibold tabular-nums hover:bg-accent" aria-label="Playback speed">{speed}×</button>
              <button onClick={() => { audioRef.current?.pause(); setDismissed(true); }} className="rounded-full p-2 text-muted-foreground hover:bg-accent" aria-label="Close player"><XIcon className="size-4" /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
