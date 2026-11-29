"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, Square, Volume2 } from "lucide-react";
import { getLanguageOption } from "@/lib/languages";
import type { AlarmSound, LanguageCode } from "@/lib/types";
import { cn } from "@/lib/utils";

export function playAlarmChime(sound: AlarmSound = "soft-chime") {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const notes =
      sound === "classic-bell"
        ? [784, 987.77, 784]
        : sound === "gentle-pulse"
          ? [440, 523.25]
          : [523.25, 659.25, 783.99];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = sound === "classic-bell" ? "triangle" : "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.16;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  } catch {
    // Ignore blocked audio contexts without user gesture
  }
}

export function AudioPlayback({
  text,
  language,
  label = "Listen",
  compact = false,
  className,
}: {
  text: string;
  language: LanguageCode;
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const [usedFallback, setUsedFallback] = useState(false);
  const timerRef = useRef<number | null>(null);

  function stop() {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlaying(false);
  }

  function play() {
    stop();
    const meta = getLanguageOption(language);
    setPlaying(true);

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = meta.speechLocale;
        utterance.rate = 0.94;
        const voices = window.speechSynthesis.getVoices();
        const matchingVoice = voices.find(v => v.lang.toLowerCase().startsWith(meta.speechLocale.slice(0, 2).toLowerCase()));
        if (matchingVoice) utterance.voice = matchingVoice;
        setUsedFallback(!matchingVoice || language === "bho");

        utterance.onend = () => setPlaying(false);
        utterance.onerror = () => {
          setUsedFallback(true);
          playAlarmChime("soft-chime");
          timerRef.current = window.setTimeout(() => setPlaying(false), 1800);
        };
        window.speechSynthesis.speak(utterance);
        // Safety fallback if browser speechSynthesis never fires onend
        timerRef.current = window.setTimeout(() => setPlaying(false), Math.max(2500, text.length * 65));
        return;
      } catch {
        // Fallback below
      }
    }

    setUsedFallback(true);
    playAlarmChime("soft-chime");
    timerRef.current = window.setTimeout(() => setPlaying(false), 2000);
  }

  useEffect(() => () => stop(), []);

  return (
    <div className={cn("bc-audio-ctrl", compact && "is-compact", className)}>
      <button
        type="button"
        className="bc-audio-btn"
        onClick={playing ? stop : play}
        aria-pressed={playing}
        aria-label={playing ? "Stop audio playback" : `${label} in ${getLanguageOption(language).name}`}
      >
        {playing ? <Square size={14} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
        <span>{playing ? "Stop" : label}</span>
      </button>
      <button
        type="button"
        className="bc-audio-repeat"
        onClick={play}
        aria-label="Repeat spoken audio"
        title="Repeat"
      >
        <RotateCcw size={14} aria-hidden="true" />
      </button>
      {playing && (
        <span className="bc-audio-status" role="status">
          {usedFallback ? `Simulated audio (${getLanguageOption(language).name})` : `Speaking (${getLanguageOption(language).name})`}
        </span>
      )}
    </div>
  );
}
