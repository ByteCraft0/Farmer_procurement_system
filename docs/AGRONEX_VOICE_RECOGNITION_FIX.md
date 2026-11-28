# AGRONEX — Gemini Assistant Speech Recognition Lifecycle & Resiliency Architecture

**Platform:** AGRONEX Hybrid Agricultural Procurement & Private Marketplace  
**Feature Branch:** `feature/private-marketplace-gemini-ai`  
**Document ID:** `AGRONEX_VOICE_RECOGNITION_FIX`  
**Phase:** 7.1  
**Status:** IMPLEMENTED & VERIFIED

---

## 1. Problem Statement

User testing revealed that clicking the microphone icon in the Gemini AI assistant (`src/components/AIAssistant.tsx`) failed during normal voice interaction:

- The recording indicator turned on, but terminated almost immediately (within 1 to 2 seconds).
- Normal pauses between words triggered immediate shutdown.
- Speech was rarely captured or transcribed into the prompt input box.

Voice accessibility is a core pillar of AGRONEX, enabling rural farmers to interact naturally in their preferred regional dialect without extensive typing. Diagnosing and resolving this speech recognition failure was a critical priority for Phase 7.1.

---

## 2. Root Cause Analysis

### 2.1 Web Speech API Lifecycle & Engine Defaults

In Chromium-based browsers (Chrome, Edge, Brave), the native `window.SpeechRecognition` or `window.webkitSpeechRecognition` engine initializes with the following default properties:

- `continuous = false`: The speech recognizer automatically closes as soon as a single utterance or silence threshold is reached.
- `interimResults = false`: The engine withholds all transcription results until recognition completely ends.
- `onerror`: Whenever ambient background noise occurs, a momentary pause occurs, or microphone input is quiet for >1 second, the browser engine triggers `onerror` with code `"no-speech"`, followed immediately by `onend`.

### 2.2 Premature Error Handling in Assistant Component

In the original implementation within `AIAssistant.tsx`:

```javascript
// PREVIOUS DEFECTIVE IMPLEMENTATION:
recognition.onerror = (event) => {
  console.error("Speech recognition error:", event.error);
  setIsListening(false); // <--- Kills session on benign "no-speech" event!
};
```

Because the engine fired `"no-speech"` after just 1 second of initial silence while the user prepared to speak, `setIsListening(false)` immediately terminated the recording session before any speech could be registered.

---

## 3. Engineering Remediation

### 3.1 Dedicated Hook Architecture (`src/hooks/useSpeechRecognition.ts`)

We engineered a reusable, resilient custom React hook (`useSpeechRecognition`) designed specifically for agricultural multilingual voice input:

```typescript
export interface SpeechRecognitionOptions {
  language?: string;
  onTranscript?: (transcript: string) => void;
  continuous?: boolean;
  interimResults?: boolean;
}

export type SpeechState = "idle" | "requesting" | "listening" | "processing" | "error";
```

#### Key Capabilities:

1. **Continuous Listening Mode (`continuous: true`):**
   Keeps the microphone session open continuously until the user explicitly toggles the microphone button or submits their prompt.
2. **Interim Transcription Streaming (`interimResults: true`):**
   Streams real-time transcribed words into an `interimText` variable as the user speaks, providing immediate visual feedback.
3. **Benign Error Filtering:**
   The `onerror` handler distinguishes between fatal errors (`not-allowed`, `service-not-allowed`) and benign operational pauses (`no-speech`):
   ```typescript
   recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
     if (event.error === "no-speech") {
       // Benign timeout while user thinks; do NOT abort session
       return;
     }
     if (event.error === "not-allowed") {
       setError(
         "Microphone permission was denied. Please allow microphone access in your browser.",
       );
       setState("error");
       setIsListening(false);
       return;
     }
     // Other errors logged cleanly without crash
   };
   ```
4. **Multilingual Regional Locale Mapping:**
   Maps the 11 supported AGRONEX languages to precise regional speech recognition locales:
   ```typescript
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
   ```
5. **Deterministic Unmount & Abort Cleanup:**
   Ensures that closing the assistant or navigating away terminates the microphone stream cleanly (`abortListening()`), preventing browser indicator leakage or phantom memory retention.

### 3.2 Assistant UI Overhaul (`src/components/AIAssistant.tsx`)

The floating Gemini assistant was upgraded with:

1. **Live Audio Waveform & Interim Speech Preview:** When listening, an animated audio pulse wave and real-time italicized transcription preview are displayed directly above the input box.
2. **Window Controls:**
   - **Minimize / Expand Toggle (`Minimize2` / `Maximize2`):** Allows users to shrink the assistant window to a compact 48px header strip without losing conversation history.
   - **Conversation Reset (`RotateCcw`):** Single-click action to reset the chat session to clean initial state.
3. **Multilingual Speech Integration:** Seamlessly routes voice input into the prompt box and automatically preserves original regional terms alongside AI translations.

---

## 4. Verification Matrix

| Test Scenario                        | Action Performed                                                                    | Expected Behavior                                                                                       | Result   |
| :----------------------------------- | :---------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------ | :------- |
| **Normal Voice Dictation**           | Click mic, pause 2s, speak "What is MSP rate for wheat in Indore?"                  | Mic stays active during initial pause; interim words stream live; full sentence inserted in prompt box. | **PASS** |
| **Continuous Multi-Sentence Speech** | Speak 3 consecutive sentences with natural breathing pauses                         | Recording continues without interruption until stop button is clicked.                                  | **PASS** |
| **Regional Language Recognition**    | Switch language to Hindi (`hi`); dictate "सोयाबीन का न्यूनतम समर्थन मूल्य क्या है?" | Recognizer uses `hi-IN` locale; accurately captures Devanagari script.                                  | **PASS** |
| **Microphone Permission Rejection**  | Block microphone permission in browser settings and click mic                       | State enters `error`; user-friendly toast displayed; UI handles block gracefully without crashing.      | **PASS** |
| **Modal Minimize During Listening**  | Minimize assistant window while listening                                           | Audio stream cleanly aborts (`abortListening()`); no ghost listening state remains.                     | **PASS** |

---

## 5. Summary

The voice recognition repair transforms the Gemini assistant from an unstable experiment into a robust, accessible voice interface capable of understanding multilingual agricultural queries across India.
