"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Mic, MicOff, Send, Sparkles } from "lucide-react";
import { AudioPlayback } from "@/components/audio-playback";
import { LanguageSelector } from "@/components/language-selector";
import { Button } from "@/components/ui/button";
import { getLanguageOption, SAMPLE_VOICE_COMMANDS } from "@/lib/languages";
import { transcribeAudio } from "@/lib/services";
import { useAppStore } from "@/lib/store";
import type { LanguageCode } from "@/lib/types";
import { cn } from "@/lib/utils";

type AssistantPhase = "idle" | "listening" | "processing" | "speaking" | "success" | "error";

type SpeechRecConstructor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function VoiceAssistant({
  title = "Voice Care Assistant",
  subtitle = "Speak naturally or tap a sample command. Simulated speech fallback works on any device.",
  sampleCommands = SAMPLE_VOICE_COMMANDS,
  autoNavigate = true,
  onTranscriptAction,
  compact = false,
  className,
}: {
  title?: string;
  subtitle?: string;
  sampleCommands?: string[];
  autoNavigate?: boolean;
  onTranscriptAction?: (transcript: string, language: LanguageCode) => Promise<string | void> | string | void;
  compact?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const { state, setLanguage, showToast } = useAppStore();
  const [phase, setPhase] = useState<AssistantPhase>("idle");
  const [transcript, setTranscript] = useState("");
  const [replyText, setReplyText] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [manualText, setManualText] = useState("");
  const [simulated, setSimulated] = useState(false);
  const recognitionRef = useRef<InstanceType<SpeechRecConstructor> | null>(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  async function processTranscript(spokenText: string, isSimulated: boolean) {
    if (!spokenText.trim()) {
      setPhase("error");
      setErrorMsg("No speech detected. Try again or tap one of the quick voice commands below.");
      return;
    }

    setPhase("processing");
    setErrorMsg("");
    setTranscript(spokenText);
    setSimulated(isSimulated);

    try {
      if (onTranscriptAction) {
        const customReply = await onTranscriptAction(spokenText, state.language);
        if (customReply) {
          setReplyText(customReply);
          setPhase("success");
          return;
        }
      }

      const res = await transcribeAudio(state, spokenText, state.language);
      const reply = res.command.spokenReply[state.language] ?? res.command.spokenReply.en;
      setReplyText(reply);
      setPhase(res.command.href ? "speaking" : "success");

      if (autoNavigate && res.command.href) {
        showToast(reply, "info");
        router.push(res.command.href);
      }
    } catch (cause) {
      setPhase("error");
      setErrorMsg(cause instanceof Error ? cause.message : "Could not process voice command.");
    }
  }

  function startListening() {
    setErrorMsg("");
    if (typeof window === "undefined") return;

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: SpeechRecConstructor }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: SpeechRecConstructor }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setPhase("listening");
      setSimulated(true);
      window.setTimeout(() => {
        const sample = sampleCommands[0] ?? "Show my medicines";
        void processTranscript(sample, true);
      }, 1100);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = getLanguageOption(state.language).speechLocale;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;
      setPhase("listening");

      let handled = false;
      rec.onresult = event => {
        handled = true;
        const text = event.results?.[0]?.[0]?.transcript ?? "";
        void processTranscript(text, false);
      };
      rec.onerror = event => {
        handled = true;
        setPhase("error");
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setErrorMsg("Microphone permission was denied. You can still type a command or tap any sample prompt below.");
        } else {
          setErrorMsg(`Microphone unavailable (${event.error}). Use the simulated prompts or text input below.`);
        }
      };
      rec.onend = () => {
        if (!handled) {
          setPhase(current => (current === "listening" ? "idle" : current));
        }
      };
      rec.start();
    } catch {
      setPhase("error");
      setErrorMsg("Microphone could not start. Tap any quick voice command below.");
    }
  }

  function stopListening() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop error
    }
    setPhase("idle");
  }

  const listening = phase === "listening";

  return (
    <section className={cn("bc-voice-card", compact && "is-compact", className)} aria-label={title}>
      <div className="bc-voice-head">
        <div>
          <span className="bc-voice-eyebrow">
            <Sparkles size={13} aria-hidden="true" />Voice-First Assistant · Simulated ASR/Translation Ready
          </span>
          <h3>{title}</h3>
          {!compact && <p>{subtitle}</p>}
        </div>
        <LanguageSelector value={state.language} onChange={setLanguage} compact={compact} />
      </div>

      <div className="bc-voice-controls">
        <button
          type="button"
          className={cn("bc-mic-btn", listening && "is-listening")}
          onClick={listening ? stopListening : startListening}
          aria-pressed={listening}
          aria-label={listening ? "Stop voice recording" : "Start voice command"}
        >
          {listening ? <MicOff size={22} aria-hidden="true" /> : <Mic size={22} aria-hidden="true" />}
          <span>{listening ? "Stop listening" : "Speak now"}</span>
        </button>

        <div className={cn("bc-waveform", listening && "is-active")} aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>

        <form
          className="bc-voice-manual"
          onSubmit={event => {
            event.preventDefault();
            if (!manualText.trim()) return;
            const text = manualText;
            setManualText("");
            void processTranscript(text, true);
          }}
        >
          <input
            type="text"
            value={manualText}
            onChange={event => setManualText(event.target.value)}
            placeholder="Or type a spoken command…"
            aria-label="Type a simulated voice command"
          />
          <Button type="submit" aria-label="Run command">
            <Send size={15} aria-hidden="true" />
          </Button>
        </form>
      </div>

      <div className="bc-voice-chips" role="group" aria-label="Sample voice commands">
        {sampleCommands.map(cmd => (
          <button
            key={cmd}
            type="button"
            className="bc-voice-chip"
            onClick={() => void processTranscript(cmd, true)}
          >
            “{cmd}”
          </button>
        ))}
      </div>

      {(phase !== "idle" || transcript || errorMsg) && (
        <div className="bc-voice-output" aria-live="polite">
          {phase === "listening" && <p className="bc-voice-state">Listening in {getLanguageOption(state.language).name}…</p>}
          {phase === "processing" && <p className="bc-voice-state">Understanding your request…</p>}
          {phase === "error" && (
            <p className="bc-voice-err" role="alert">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{errorMsg}</span>
            </p>
          )}
          {transcript && phase !== "listening" && phase !== "processing" && (
            <div className="bc-voice-result">
              <div className="bc-voice-transcript">
                <strong>{simulated ? "Simulated Transcript:" : "Heard:"}</strong> “{transcript}”
              </div>
              {replyText && (
                <div className="bc-voice-reply">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>{replyText}</span>
                  <AudioPlayback text={replyText} language={state.language} label="Play reply" compact />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
