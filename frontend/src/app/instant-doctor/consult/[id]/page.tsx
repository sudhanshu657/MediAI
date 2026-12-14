"use client";

import React, { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  FileCheck2,
  Loader2,
  Mic,
  PhoneCall,
  Send,
  Volume2,
} from "lucide-react";
import { DoctorAvatar } from "@/components/DoctorAvatar";
import {
  ConsultationSummary,
  ConsultMessage,
  endConsultation,
  fetchConsultHistory,
  sendConsultTurn,
} from "@/services/consultApi";

type VoicePhase = "ready" | "listening" | "thinking" | "speaking";

export default function ConsultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: consultId } = use(params);
  const router = useRouter();

  const [consultation, setConsultation] = useState<ConsultationSummary | null>(
    null
  );
  const [messages, setMessages] = useState<ConsultMessage[]>([]);
  const [phase, setPhase] = useState<VoicePhase>("ready");
  const [emergencyBanner, setEmergencyBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [textInput, setTextInput] = useState("");
  const [ending, setEnding] = useState(false);
  const [loadingInit, setLoadingInit] = useState(true);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const speechTranscriptRef = useRef<string>("");
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    fetchConsultHistory(consultId)
      .then((data) => {
        setConsultation(data.consultation);
        setMessages(data.messages);
        if (data.consultation.status === "escalated") {
          setEmergencyBanner("Call 108 or 112 now or go to the nearest hospital");
        }
      })
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "Failed to load consultation."
        )
      )
      .finally(() => setLoadingInit(false));

    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioRef.current?.pause();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [consultId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function playDoctorVoice(audioB64: string | null, replyText: string) {
    if (audioB64) {
      try {
        const audio = new Audio(`data:audio/mp3;base64,${audioB64}`);
        audioRef.current = audio;
        setPhase("speaking");
        audio.onended = () => setPhase("ready");
        audio.onerror = () => setPhase("ready");
        void audio.play().catch(() => setPhase("ready"));
        return;
      } catch {
        // Fall through to browser speechSynthesis
      }
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(replyText);
      utter.rate = 0.98;
      setPhase("speaking");
      utter.onend = () => setPhase("ready");
      utter.onerror = () => setPhase("ready");
      window.speechSynthesis.speak(utter);
    } else {
      setPhase("ready");
    }
  }

  async function processTurn(payload: {
    audio?: Blob;
    text?: string;
    fallbackTranscript?: string;
  }) {
    setError(null);
    setPhase("thinking");
    try {
      let res;
      try {
        res = await sendConsultTurn(consultId, {
          audio: payload.audio,
          text: payload.text,
        });
      } catch (audioErr) {
        if (payload.audio && payload.fallbackTranscript?.trim()) {
          res = await sendConsultTurn(consultId, {
            text: payload.fallbackTranscript.trim(),
          });
        } else {
          throw audioErr;
        }
      }
      const now = new Date().toISOString();
      setMessages((prev) => [
        ...prev,
        { id: Date.now(), role: "patient", text: res.patientText, created_at: now },
        { id: Date.now() + 1, role: "doctor", text: res.reply, created_at: now },
      ]);

      if (res.emergency) {
        setEmergencyBanner(
          res.message || "Call 108 or 112 now or go to the nearest hospital"
        );
        setConsultation((prev) =>
          prev ? { ...prev, status: "escalated" } : prev
        );
      }

      playDoctorVoice(res.audio, res.reply);
    } catch (err) {
      setPhase("ready");
      setError(
        err instanceof Error ? err.message : "Failed to send message."
      );
    }
  }

  async function startRecording() {
    if (phase === "thinking" || consultation?.status === "completed") return;
    setError(null);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError(
        "Voice recording is not supported in this browser. Please type your message below."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      chunksRef.current = [];
      speechTranscriptRef.current = "";

      // Run browser SpeechRecognition alongside MediaRecorder as a zero-quota fallback
      type SpeechRecCtor = new () => {
        continuous: boolean;
        interimResults: boolean;
        lang: string;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      const win = window as unknown as {
        SpeechRecognition?: SpeechRecCtor;
        webkitSpeechRecognition?: SpeechRecCtor;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = "en-IN";
          rec.onresult = (ev) => {
            let combined = "";
            for (let i = 0; i < ev.results.length; i += 1) {
              combined += ev.results[i][0]?.transcript || "";
            }
            speechTranscriptRef.current = combined.trim();
          };
          rec.onerror = () => undefined;
          rec.start();
          recognitionRef.current = rec;
        } catch {
          recognitionRef.current = null;
        }
      }

      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : undefined,
      });

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        try {
          recognitionRef.current?.stop();
        } catch {
          // ignore
        }
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const fallbackText = speechTranscriptRef.current;
        if (blob.size >= 2000) {
          void processTurn({ audio: blob, fallbackTranscript: fallbackText });
        } else if (fallbackText) {
          void processTurn({ text: fallbackText });
        } else {
          setPhase("ready");
          setError("Hold the microphone button while speaking, then release.");
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setPhase("listening");
    } catch {
      setPhase("ready");
      setError(
        "Microphone permission was denied. Allow mic access in your browser settings or type your message below."
      );
    }
  }

  function stopRecording() {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      mediaRecorderRef.current.stop();
    }
  }

  async function handleEndConsultation() {
    setEnding(true);
    setError(null);
    try {
      await endConsultation(consultId);
      router.push(`/instant-doctor/consult/${consultId}/report`);
    } catch (err) {
      setEnding(false);
      setError(
        err instanceof Error ? err.message : "Could not generate report."
      );
    }
  }

  const phaseLabel: Record<VoicePhase, string> = {
    ready: "Hold mic to speak, or type below",
    listening: "Listening...",
    thinking: "Doctor is thinking...",
    speaking: "Speaking...",
  };

  if (loadingInit) {
    return (
      <main className="mx-auto flex max-w-4xl items-center justify-center px-4 py-20 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" />
        Loading consultation...
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/instant-doctor"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Doctors
        </Link>

        <button
          type="button"
          onClick={() => void handleEndConsultation()}
          disabled={ending}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
        >
          {ending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileCheck2 className="h-3.5 w-3.5" />
          )}
          End &amp; get report
        </button>
      </div>

      {/* Emergency Banner */}
      {emergencyBanner && (
        <div className="mb-4 flex flex-col justify-between gap-3 rounded-2xl border-2 border-rose-500 bg-rose-50 p-4 text-rose-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="text-sm font-bold">Emergency Warning</p>
              <p className="text-xs font-medium">{emergencyBanner}</p>
            </div>
          </div>
          <a
            href="tel:108"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-rose-700"
          >
            <PhoneCall className="h-4 w-4" />
            Call 108
          </a>
        </div>
      )}

      {/* Doctor Header Card */}
      {consultation && (
        <div className="mb-4 flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <DoctorAvatar
            src={consultation.doctor_image_url}
            name={consultation.doctor_name}
            pulsing={phase === "speaking"}
            sizeClass="h-16 w-16 sm:h-20 sm:w-20"
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-bold text-slate-900 sm:text-lg">
              {consultation.doctor_name}
            </h1>
            <p className="text-xs font-medium text-blue-700">
              {consultation.doctor_specialty}
            </p>
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {phase === "speaking" && (
                <Volume2 className="h-3.5 w-3.5 text-emerald-600" />
              )}
              {phase === "listening" && (
                <Mic className="h-3.5 w-3.5 animate-pulse text-rose-600" />
              )}
              {phase === "thinking" && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              )}
              <span>{phaseLabel[phase]}</span>
            </div>
          </div>
        </div>
      )}

      {/* Transcript */}
      <div className="mb-4 flex h-[320px] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:h-[360px]">
        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Hold the microphone button below and describe how you feel, or type
              your symptoms.
            </p>
          ) : (
            messages.map((m, idx) => (
              <div
                key={`${m.id}-${idx}`}
                className={`flex ${
                  m.role === "patient" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed sm:max-w-[75%] ${
                    m.role === "patient"
                      ? "bg-blue-600 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-800"
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))
          )}
          <div ref={chatEndRef} />
        </div>
      </div>

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-medium text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Hold-to-Talk + Text Fallback Controls */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex justify-center">
          <button
            type="button"
            onMouseDown={() => void startRecording()}
            onMouseUp={stopRecording}
            onMouseLeave={stopRecording}
            onTouchStart={(e) => {
              e.preventDefault();
              void startRecording();
            }}
            onTouchEnd={(e) => {
              e.preventDefault();
              stopRecording();
            }}
            disabled={phase === "thinking" || consultation?.status === "completed"}
            className={`inline-flex select-none items-center gap-2.5 rounded-full px-8 py-4 text-sm font-bold text-white shadow-md transition active:scale-95 disabled:opacity-50 ${
              phase === "listening"
                ? "bg-rose-600 ring-4 ring-rose-200"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            <Mic className="h-5 w-5" />
            {phase === "listening" ? "Release to Send" : "Hold to Speak"}
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = textInput.trim();
            if (!val) return;
            setTextInput("");
            void processTurn({ text: val });
          }}
          className="flex items-center gap-2 border-t border-slate-100 pt-3"
        >
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            disabled={phase === "thinking" || consultation?.status === "completed"}
            placeholder="Or type your message in English, Hindi, or Hinglish..."
            className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={
              phase === "thinking" ||
              !textInput.trim() ||
              consultation?.status === "completed"
            }
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      {/* Mandatory Consult Disclaimer */}
      <p className="mt-4 text-center text-xs text-slate-500">
        Disclaimer: AI-generated guidance, not a medical diagnosis or
        prescription. For emergencies, call <strong>108</strong> or{" "}
        <strong>112</strong>.
      </p>
    </main>
  );
}
