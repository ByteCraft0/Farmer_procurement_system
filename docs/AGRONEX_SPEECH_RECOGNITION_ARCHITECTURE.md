# AGRONEX — Speech Recognition & Audio Transcription Architecture

**Document Version:** 1.0.0  
**Phase:** 7.2 Core Architectural Document  
**Target Systems:** Client React Application (`src/hooks/useSpeechRecognition.ts`), Backend AI Gateway (`backend/routes/aiRoutes.js`, `backend/services/geminiService.js`)  
**Status:** PRODUCTION READY

---

## 1. Context & Motivation

Agronex serves a diverse demographic of farmers across regional India who often rely on voice input due to literacy variations, field lighting conditions, or regional keyboard availability. In Phase 7, voice recognition was reliant entirely on the browser's native `SpeechRecognition` or `webkitSpeechRecognition` API.

In real-world deployment on Chromium and WebKit browsers, the native Web Speech API frequently fails with generic `network` errors, `aborted` events, or total silence because Chrome routes audio through proprietary Google servers that may be rate-limited, unreachable on rural mobile networks, or unavailable in unauthenticated webviews.

Phase 7.2 introduces a resilient, dual-engine voice architecture combining client-side native recognition with an immediate, consent-based `MediaRecorder` audio capture fallback and backend Gemini multimodal transcription.

---

## 2. Dual-Engine Architecture Overview

```
                      ┌──────────────────────────────────────┐
                      │ User clicks Voice / Mic Button (UI)  │
                      └──────────────────┬───────────────────┘
                                         │
                                         ▼
                 ┌─────────────────────────────────────────────────┐
                 │ Browser Web Speech API Available & Supported?   │
                 └──────────────┬───────────────────┬──────────────┘
                                │ Yes               │ No
                                ▼                   │
                 ┌─────────────────────────────┐    │
                 │ Attempt Native Recognition  │    │
                 └──────────────┬──────────────┘    │
                                │                   │
             ┌──────────────────┴───────────────┐   │
             │ Status / Event                   │   │
             ▼                                  ▼   │
      ┌─────────────┐                    ┌──────────┴──────────┐
      │  onresult   │                    │ onerror ('network', │
      │ (Streaming) │                    │  'not-allowed',etc) │
      └──────┬──────┘                    └──────────┬──────────┘
             │                                      │
             ▼                                      ▼
     [Populate Input]                ┌───────────────────────────────┐
                                     │ Auto-Trigger Audio Recording  │
                                     │ (MediaRecorder + User Prompt) │
                                     └──────────────┬────────────────┘
                                                    │
                                                    ▼
                                     ┌───────────────────────────────┐
                                     │ Stream Chunks to In-Memory    │
                                     │ Blob (audio/webm, opus, mp4)  │
                                     │ (Live Timer, Max 45 Seconds)  │
                                     └──────────────┬────────────────┘
                                                    │
                                                    ▼
                                     ┌───────────────────────────────┐
                                     │ POST /api/ai/transcribe-audio │
                                     │ (Base64 payload + MIME type)  │
                                     └──────────────┬────────────────┘
                                                    │
                                                    ▼
                                     ┌───────────────────────────────┐
                                     │ Backend: Gemini 2.5 Flash     │
                                     │ Multimodal Speech-to-Text     │
                                     └──────────────┬────────────────┘
                                                    │
                                                    ▼
                                     ┌───────────────────────────────┐
                                     │ Extracted Text Returned       │
                                     │ & Injected into Input Field   │
                                     └───────────────────────────────┘
```

---

## 3. Client Implementation: `useSpeechRecognition` Hook

The centralized React hook is implemented in [src/hooks/useSpeechRecognition.ts](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/src/hooks/useSpeechRecognition.ts).

### 3.1 State Machine

The hook manages an explicit state machine with the following states:

- `idle`: Microphone is dormant.
- `requesting`: Awaiting user microphone permission for audio capture.
- `listening`: Native Web Speech recognition actively streaming transcripts.
- `recording_fallback`: Secondary `MediaRecorder` capturing raw audio buffers with active second countdown (max 45 seconds).
- `transcribing`: Audio buffer dispatched to `POST /api/ai/transcribe-audio`; awaiting Gemini response.
- `error`: Fatal error or permission denied; helpful error toast presented.

### 3.2 Error Interception & Automatic Fallback

When the native recognition engine emits an error:

```typescript
recognition.onerror = (event: BrowserSpeechRecognitionErrorEvent) => {
  if (event.error === "aborted" && isExplicitStopRef.current) {
    return;
  }

  // Network failure or audio-capture failure triggers immediate fallback
  if (
    event.error === "network" ||
    event.error === "audio-capture" ||
    event.error === "not-allowed"
  ) {
    toast.info("Browser speech service unavailable. Switching to high-accuracy audio recording...");
    setFallbackOffered(true);
    startAudioRecordingFallback();
    return;
  }

  toast.error(`Voice recognition error: ${event.error}. You can type directly.`);
  setSpeechState("idle");
};
```

### 3.3 Dynamic MIME Type Selection

To guarantee cross-browser compatibility across Safari on iOS, Chrome on Android, and Desktop browsers, the recording fallback negotiates the best supported container:

```typescript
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
```

---

## 4. Backend Multimodal Transcription Service

Implemented in [backend/services/geminiService.js](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/backend/services/geminiService.js) and exposed via [backend/routes/aiRoutes.js](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/backend/routes/aiRoutes.js).

### 4.1 Endpoint Specification

- **Route:** `POST /api/ai/transcribe-audio`
- **Authentication:** Public or Session-Authenticated (rate limited at 30 requests per minute per IP).
- **Request Body:**
  ```json
  {
    "audioBase64": "<base64_encoded_audio_data>",
    "mimeType": "audio/webm",
    "language": "hi"
  }
  ```
- **Response Body:**
  ```json
  {
    "success": true,
    "transcript": "गेहूं के 50 क्विंटल का भाव क्या है?",
    "language": "hi"
  }
  ```

### 4.2 Security & Defensive Controls

1. **Payload Size Limitation:** Maximum 10MB audio buffer (`10 * 1024 * 1024` bytes) enforced prior to base64 buffer conversion.
2. **MIME Type Whitelist:**
   - `audio/webm`
   - `audio/webm;codecs=opus`
   - `audio/mp4`
   - `audio/ogg`
   - `audio/wav`
   - `audio/mpeg`
   - `audio/aac`
     Invalid MIME types receive immediate `400 Bad Request`.
3. **Prompt Integrity & Clean Transcription:**
   The prompt instructs Gemini:
   > _"You are an accurate multilingual speech-to-text audio transcriber for the AGRONEX agricultural platform. Listen to the provided audio file and transcribe all spoken speech verbatim into written text. Expected spoken language: <LANGUAGE>. Return ONLY the transcribed text. Do not add conversational remarks, punctuation explanations, or meta-comments."_

---

## 5. Multilingual Language Code Mapping

Agronex maps the 11 national languages to their standard BCP-47 locale tags for both native recognition and Gemini audio instructions:

| Code | Language  | BCP-47 Locale | Native Recognition Support | Gemini Multimodal Support |
| ---- | --------- | ------------- | -------------------------- | ------------------------- |
| `en` | English   | `en-IN`       | Full                       | High                      |
| `hi` | Hindi     | `hi-IN`       | Full                       | High                      |
| `pa` | Punjabi   | `pa-IN`       | Full                       | High                      |
| `mr` | Marathi   | `mr-IN`       | Full                       | High                      |
| `bn` | Bengali   | `bn-IN`       | Full                       | High                      |
| `gu` | Gujarati  | `gu-IN`       | Full                       | High                      |
| `ta` | Tamil     | `ta-IN`       | Full                       | High                      |
| `te` | Telugu    | `te-IN`       | Full                       | High                      |
| `kn` | Kannada   | `kn-IN`       | Full                       | High                      |
| `ml` | Malayalam | `ml-IN`       | Full                       | High                      |
| `ur` | Urdu      | `ur-IN`       | Full                       | High                      |

---

## 6. Verification and Regression Testing

The automated test suite in [backend/test/phase7_2.test.js](file:///C:/Users/a2301/.gemini/antigravity/worktrees/Farmer_procurement_system/hybrid_marketplace_gemini_ai/backend/test/phase7_2.test.js) validates:

- Rejection of missing audio payloads (`400 Bad Request`).
- Rejection of unsupported or spoofed MIME types (`400 Bad Request`).
- Graceful error handling when external API credentials are simulated offline or rate-limited.
