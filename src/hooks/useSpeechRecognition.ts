/**
 * AGRONEX Centralized Speech Recognition & Audio Fallback Hook
 *
 * Implements a dual-engine speech-to-text architecture:
 * 1. Primary Method: Browser-native SpeechRecognition (webkitSpeechRecognition) with continuous listening.
 * 2. Secondary Fallback Method: MediaRecorder audio capture with Gemini multimodal transcription.
 *
 * Handles:
 * - Idle, requesting, listening, recording_fallback, transcribing, processing, error states
 * - Graceful handling of network errors and browser service unavailability
 * - Consent-based audio capture with explicit user activation
 * - Multilingual support across 11 Indian languages
 * - Resource cleanup on unmount or cancellation
 */

import { useState, useRef, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { transcribeAudioApi } from "@/lib/marketplaceApi";

export type SpeechState =
  | "idle"
  | "requesting"
  | "listening"
  | "recording_fallback"
  | "transcribing"
  | "processing"
  | "error";

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      length: number;
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export const SPEECH_LANG_MAP: Record<string, string> = {
  en: "en-IN",
  hi: "hi-IN",
  pa: "pa-IN",
  mr: "mr-IN",
  bn: "bn-IN",
  gu: "gu-IN",
  ta: "ta-IN",
  te: "te-IN",
  kn: "kn-IN",
  ml: "ml-IN",
  ur: "ur-IN",
};

export function useSpeechRecognition({
  language = "en",
  onTranscriptChange,
}: {
  language?: string;
  onTranscriptChange?: (text: string, isFinal: boolean) => void;
} = {}) {
  const [speechState, setSpeechState] = useState<SpeechState>("idle");
  const [interimText, setInterimText] = useState("");
  const [fallbackOffered, setFallbackOffered] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const isExplicitStopRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const stopListeningRef = useRef<() => void>(() => {});

  // Clean up recording timer
  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecordingSeconds(0);
  }, []);

  // Clean up media stream tracks
  const stopStream = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore
        }
      });
      mediaStreamRef.current = null;
    }
  }, []);

  // -------------------------------------------------------------
  // Secondary Fallback: MediaRecorder Audio Capture
  // -------------------------------------------------------------

  const startAudioRecordingFallback = useCallback(async () => {
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("Audio recording is not supported on this browser.");
      setSpeechState("error");
      return;
    }

    try {
      setSpeechState("requesting");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      let mimeType = "audio/webm";
      if (typeof MediaRecorder.isTypeSupported === "function") {
        if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
          mimeType = "audio/webm;codecs=opus";
        } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
          mimeType = "audio/mp4";
        } else if (MediaRecorder.isTypeSupported("audio/ogg")) {
          mimeType = "audio/ogg";
        }
      }

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstart = () => {
        setSpeechState("recording_fallback");
        setInterimText("Recording voice note (Gemini transcription fallback)...");
        setRecordingSeconds(0);
        timerRef.current = window.setInterval(() => {
          setRecordingSeconds((prev) => {
            if (prev >= 45) {
              // Auto stop at 45 seconds max recording
              stopListeningRef.current();
              return 45;
            }
            return prev + 1;
          });
        }, 1000);
      };

      recorder.onstop = async () => {
        clearTimer();
        stopStream();

        const rawMime = recorder.mimeType || "audio/webm";
        const cleanMime = rawMime.split(";")[0] || "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type: cleanMime });

        if (audioBlob.size === 0) {
          setSpeechState("idle");
          setInterimText("");
          return;
        }

        setSpeechState("transcribing");
        setInterimText("Transcribing audio with Gemini AI...");

        try {
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          reader.onloadend = async () => {
            try {
              const base64Data = String(reader.result || "");
              const result = await transcribeAudioApi({
                audioBase64: base64Data,
                mimeType: cleanMime,
                language,
              });

              if (result.transcript && onTranscriptChange) {
                onTranscriptChange(result.transcript, true);
                toast.success("Voice transcribed successfully!");
              } else if (!result.transcript) {
                toast.info("No speech detected in recording. You can try again or type directly.");
              }
            } catch (err) {
              toast.error(
                err instanceof Error ? err.message : "Failed to transcribe audio recording.",
              );
            } finally {
              setSpeechState("idle");
              setInterimText("");
            }
          };
        } catch {
          setSpeechState("idle");
          setInterimText("");
        }
      };

      recorder.start(500); // 500ms chunk interval
    } catch (err) {
      console.error("Audio recording error:", err);
      toast.error("Microphone access was denied or audio device is unavailable.");
      setSpeechState("error");
    }
  }, [language, onTranscriptChange, clearTimer, stopStream]);

  // -------------------------------------------------------------
  // Stop & Abort Methods
  // -------------------------------------------------------------

  const stopListening = useCallback(() => {
    isExplicitStopRef.current = true;

    // Stop native recognition if active
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }

    // Stop media recorder if active
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      try {
        mediaRecorderRef.current.stop();
        return; // onstop handler will finalize transcription and transition to idle
      } catch {
        // Ignore
      }
    }

    clearTimer();
    stopStream();
    setSpeechState("idle");
    setInterimText("");
  }, [clearTimer, stopStream]);

  stopListeningRef.current = stopListening;

  const abortListening = useCallback(() => {
    isExplicitStopRef.current = true;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      try {
        // Empty chunks so onstop does not transcribe
        audioChunksRef.current = [];
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }

    clearTimer();
    stopStream();
    setSpeechState("idle");
    setInterimText("");
  }, [clearTimer, stopStream]);

  // -------------------------------------------------------------
  // Primary Method: Browser Native SpeechRecognition
  // -------------------------------------------------------------

  const startListening = useCallback(() => {
    if (typeof window === "undefined") return;

    const windowWithSpeech = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };

    const SpeechRecognitionClass =
      windowWithSpeech.SpeechRecognition || windowWithSpeech.webkitSpeechRecognition;

    // If browser lacks native SpeechRecognition, automatically use MediaRecorder fallback
    if (!SpeechRecognitionClass) {
      setFallbackOffered(true);
      toast.info("Browser speech service is unavailable. Using audio recording fallback.");
      startAudioRecordingFallback();
      return;
    }

    // Abort existing instance if active
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
    }

    setSpeechState("requesting");
    isExplicitStopRef.current = false;
    setInterimText("");

    try {
      const recognition = new SpeechRecognitionClass();
      recognition.lang = SPEECH_LANG_MAP[language] || "en-IN";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setSpeechState("listening");
      };

      recognition.onresult = (event: BrowserSpeechRecognitionEvent) => {
        let finalTrans = "";
        let interimTrans = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res) {
            const transcript = res[0]?.transcript || "";
            if (res.isFinal) {
              finalTrans += transcript;
            } else {
              interimTrans += transcript;
            }
          }
        }

        setInterimText(interimTrans);

        if (finalTrans && onTranscriptChange) {
          onTranscriptChange(finalTrans.trim(), true);
        } else if (interimTrans && onTranscriptChange) {
          onTranscriptChange(interimTrans.trim(), false);
        }
      };

      recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
        // Benign silence pause
        if (event.error === "no-speech") {
          return;
        }

        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          toast.error(
            "Microphone permission was denied. Please allow microphone access in your browser.",
          );
          setSpeechState("error");
          isExplicitStopRef.current = true;
          return;
        }

        // Browser speech service network error
        if (event.error === "network") {
          setFallbackOffered(true);
          toast.error(
            "Speech recognition service network error. Switching to voice recording fallback.",
          );
          setSpeechState("idle");
          // Offer instant switch to audio recording fallback
          startAudioRecordingFallback();
          return;
        }

        setSpeechState("error");
      };

      recognition.onend = () => {
        if (!isExplicitStopRef.current && speechState === "listening") {
          setSpeechState("idle");
          setInterimText("");
        } else if (isExplicitStopRef.current) {
          setSpeechState("idle");
          setInterimText("");
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setFallbackOffered(true);
      toast.info("Native speech input failed. Switching to audio recording fallback.");
      startAudioRecordingFallback();
    }
  }, [language, onTranscriptChange, startAudioRecordingFallback, speechState]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      isExplicitStopRef.current = true;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
      clearTimer();
      stopStream();
    };
  }, [clearTimer, stopStream]);

  return {
    speechState,
    isListening:
      speechState === "listening" ||
      speechState === "requesting" ||
      speechState === "recording_fallback",
    isRecordingFallback: speechState === "recording_fallback",
    isTranscribing: speechState === "transcribing",
    recordingSeconds,
    fallbackOffered,
    interimText,
    startListening,
    stopListening,
    abortListening,
    startAudioRecordingFallback,
    toggleListening: () => {
      if (
        speechState === "listening" ||
        speechState === "requesting" ||
        speechState === "recording_fallback"
      ) {
        stopListening();
      } else {
        startListening();
      }
    },
  };
}
