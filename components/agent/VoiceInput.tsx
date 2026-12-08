/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { t, useT } from "@/lib/i18n";
import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Props {
  onTranscript: (text: string) => void;
  disabled?: boolean;
}

// Brauzerning SpeechRecognition API'si (uz-UZ); qo'llamaydigan brauzerda tugma ko'rinmaydi
export default function VoiceInput({ onTranscript, disabled }: Props) {
  useT();
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const rec = useRef<any>(null);

  useEffect(() => {
    setSupported(!!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition));
    return () => rec.current?.stop();
  }, []);

  if (!supported) return null;

  const toggle = () => {
    if (rec.current) { rec.current.stop(); return; }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const r = new SR();
    r.lang = "uz-UZ";
    r.interimResults = false;
    r.onresult = (e: any) => onTranscript(e.results[0][0].transcript);
    r.onerror = () => toast.error(t("m.h9.1"));
    r.onend = () => { rec.current = null; setOn(false); };
    rec.current = r;
    setOn(true);
    r.start();
  };

  return (
    <button type="button" onClick={toggle} disabled={disabled} aria-label={t("m.h9.2")} title={t("m.h9.3")} aria-pressed={on}
      className={cn("grid h-[38px] w-[38px] flex-shrink-0 place-items-center rounded-[12px] transition-colors disabled:opacity-40",
        on ? "animate-pulse bg-[var(--danger-soft)] text-[var(--danger-strong)]" : "text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]")}>
      <Mic className="h-[18px] w-[18px]" />
    </button>
  );
}
