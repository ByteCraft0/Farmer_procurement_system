import { useState, useRef, useEffect } from "react";
import {
  X,
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sparkles,
  AlertCircle,
  Minimize2,
  Maximize2,
  RotateCcw,
} from "lucide-react";
import { useSession } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { callAiChat } from "@/lib/marketplaceApi";
import { useSpeechRecognition, SPEECH_LANG_MAP } from "@/hooks/useSpeechRecognition";
import { toast } from "sonner";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  isFallback?: boolean | undefined;
}

export function AIAssistant() {
  const { user } = useSession();
  const { language, t } = useLanguage();

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Hook speech recognition with continuous listening and audio recording fallback
  const {
    speechState,
    isListening,
    isRecordingFallback,
    isTranscribing,
    recordingSeconds,
    interimText,
    toggleListening,
    abortListening,
  } = useSpeechRecognition({
    language,
    onTranscriptChange: (text, isFinal) => {
      if (isFinal) {
        setInput((prev) => (prev ? `${prev} ${text}` : text));
      }
    },
  });

  // Stop listening if assistant is closed
  useEffect(() => {
    if (!isOpen) {
      abortListening();
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    }
  }, [isOpen, abortListening]);

  // Initial greeting
  useEffect(() => {
    if (messages.length === 0) {
      const role = user?.role || "guest";
      let greeting =
        "🌾 Welcome to AGRONEX AI! How can I assist your agricultural procurement today?";
      if (role === "farmer") {
        greeting =
          "🌾 Namaste! I can help you with crop listings, government slot bookings, counteroffers, and MSP advisory.";
      } else if (role === "enterprise_buyer") {
        greeting =
          "🏢 Welcome! I can assist with publishing bulk demand, analyzing farmer quotations, and tracking orders.";
      } else if (role === "individual_buyer") {
        greeting =
          "🛒 Hello! I can help you find fresh farm produce, submit purchase requests, and arrange pickup/delivery.";
      }

      setMessages([
        {
          id: "welcome",
          role: "assistant",
          content: greeting,
        },
      ]);
    }
  }, [user, messages.length]);

  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isMinimized]);

  function clearConversation() {
    setMessages([
      {
        id: "cleared",
        role: "assistant",
        content: "Conversation history cleared. How else can I assist your agricultural trading?",
      },
    ]);
    toast.info("Conversation reset");
  }

  // Text-to-speech output
  function speakText(msgId: string, text: string) {
    if (!window.speechSynthesis) {
      toast.error("Text-to-speech not supported in this browser.");
      return;
    }

    if (speakingId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[*#_`]/g, "");
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = SPEECH_LANG_MAP[language] || "en-IN";
    utterance.rate = 0.95;

    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);

    setSpeakingId(msgId);
    window.speechSynthesis.speak(utterance);
  }

  async function handleSend(queryText?: string) {
    const textToSend = (queryText || input).trim();
    if (!textToSend || busy) return;

    if (isListening) {
      abortListening();
    }

    setInput("");
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content: textToSend,
    };

    setMessages((prev) => [...prev, userMsg]);
    setBusy(true);

    try {
      const history = messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await callAiChat({
        message: textToSend,
        history,
        role: user?.role || "farmer",
        language,
      });

      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: res.reply,
        isFallback: res.isFallback,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content:
            "I encountered a momentary connection issue. Please check your query or try again in a moment.",
          isFallback: true,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  const promptChips =
    user?.role === "farmer"
      ? [
          "How to book a Govt procurement slot?",
          "How to create a private crop listing?",
          "How to respond to counteroffers?",
        ]
      : user?.role === "enterprise_buyer"
        ? [
            "How to publish bulk crop demand?",
            "How to evaluate farmer quotations?",
            "Export procurement records to CSV",
          ]
        : [
            "How to search organic grains?",
            "How to propose purchase price?",
            "Pickup vs delivery preferences",
          ];

  return (
    <>
      {/* Floating Toggle Button */}
      <button
        onClick={() => {
          setIsOpen((prev) => !prev);
          setIsMinimized(false);
        }}
        className="fixed bottom-6 right-6 z-50 flex size-14 items-center justify-center rounded-full bg-[#426B50] text-[#E3EBDD] shadow-xl hover:bg-[#203E2C] hover:shadow-2xl transition-all duration-200"
        title={t("aiAssistant")}
        aria-label={t("aiAssistant")}
        aria-expanded={isOpen}
      >
        {isOpen ? (
          <X className="size-6 text-[#E3EBDD]" />
        ) : (
          <div className="relative">
            <Sparkles className="size-6 text-[#E3EBDD]" />
            <span className="absolute -top-1 -right-1 flex size-2.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-[#89A383] opacity-75 animate-ping" />
              <span className="relative inline-flex size-2.5 rounded-full bg-[#89A383]" />
            </span>
          </div>
        )}
      </button>

      {/* Floating Assistant Drawer / Dialog */}
      {isOpen && (
        <aside
          role="complementary"
          aria-label="AGRONEX Multilingual AI Assistant"
          className={`fixed bottom-24 right-4 z-50 flex w-[94vw] max-w-[400px] flex-col rounded-3xl border border-[#A9BDA4] bg-[#E3EBDD] shadow-2xl sm:right-6 overflow-hidden transition-all duration-200 text-[#203E2C] ${
            isMinimized ? "h-[60px]" : "h-[540px]"
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#A9BDA4]/40 p-3 bg-[#D2DFCC]/60">
            <div className="flex items-center gap-2.5">
              <div className="grid size-7 place-items-center rounded-lg bg-[#426B50] text-[#E3EBDD] font-bold text-xs">
                AI
              </div>
              <div>
                <h3 className="text-xs font-bold tracking-wide text-[#203E2C] uppercase">
                  {t("aiAssistant")}
                </h3>
                <p className="font-mono text-[9px] uppercase tracking-wider text-[#4D6453]">
                  {t("multilingualChat")} • Gemini STT
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-[#4D6453]">
              {!isMinimized && (
                <button
                  onClick={clearConversation}
                  className="rounded-lg p-1.5 hover:bg-[#D2DFCC] hover:text-[#203E2C]"
                  title="Reset conversation"
                  aria-label="Reset conversation"
                >
                  <RotateCcw className="size-3.5" />
                </button>
              )}

              <button
                onClick={() => setIsMinimized((prev) => !prev)}
                className="rounded-lg p-1.5 hover:bg-[#D2DFCC] hover:text-[#203E2C]"
                title={isMinimized ? "Expand window" : "Minimize window"}
                aria-label={isMinimized ? "Expand window" : "Minimize window"}
              >
                {isMinimized ? (
                  <Maximize2 className="size-3.5" />
                ) : (
                  <Minimize2 className="size-3.5" />
                )}
              </button>

              <button
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-1.5 hover:bg-[#D2DFCC] hover:text-[#203E2C]"
                title="Close assistant"
                aria-label="Close assistant"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* Messages Area */}
              <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 leading-relaxed ${
                        m.role === "user"
                          ? "rounded-tr-xs bg-[#426B50] text-[#E3EBDD] font-medium"
                          : "rounded-tl-xs border border-[#A9BDA4]/50 bg-[#D2DFCC]/50 text-[#203E2C]"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{m.content}</p>
                    </div>

                    {m.role === "assistant" && (
                      <div className="mt-1 flex items-center gap-2 px-1 text-[10px] text-[#4D6453]">
                        <button
                          onClick={() => speakText(m.id, m.content)}
                          className="flex items-center gap-1 hover:text-[#426B50]"
                          title="Listen with voice"
                        >
                          {speakingId === m.id ? (
                            <>
                              <VolumeX className="size-3 text-[#426B50] animate-pulse" /> Stop voice
                            </>
                          ) : (
                            <>
                              <Volume2 className="size-3" /> Listen
                            </>
                          )}
                        </button>
                        {m.isFallback && (
                          <span className="text-amber-700 font-medium">• Offline mode</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {busy && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#A9BDA4]/40 bg-[#D2DFCC]/40 px-3 py-2 text-[#4D6453]">
                    <div className="flex items-center gap-1">
                      <span className="size-1.5 rounded-full bg-[#426B50] animate-bounce [animation-delay:-0.3s]" />
                      <span className="size-1.5 rounded-full bg-[#426B50] animate-bounce [animation-delay:-0.15s]" />
                      <span className="size-1.5 rounded-full bg-[#426B50] animate-bounce" />
                    </div>
                    <span className="font-mono text-[11px] text-[#426B50] font-medium">
                      Thinking...
                    </span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Quick Suggestion Chips */}
              <div className="flex flex-wrap gap-1.5 border-t border-[#A9BDA4]/30 bg-[#D2DFCC]/30 px-3 py-1.5">
                {promptChips.map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(chip)}
                    className="rounded-full border border-[#A9BDA4]/60 bg-[#E3EBDD] px-2 py-0.5 text-[10px] text-[#4D6453] hover:border-[#426B50] hover:text-[#203E2C] transition-colors"
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {/* Speech Recognition Active Wave / Interim Banner / Fallback */}
              {isListening && (
                <div className="flex items-center justify-between border-t border-red-300 bg-red-50 px-3 py-1 text-[10px] text-red-700">
                  <div className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-red-500 animate-ping" />
                    <span>
                      {isRecordingFallback
                        ? `Recording (${recordingSeconds}s)... Tap mic to transcribe`
                        : "Listening continuously... (Speak in your native language)"}
                    </span>
                  </div>
                  {interimText && (
                    <span className="italic opacity-80 truncate max-w-[140px]">
                      "{interimText}"
                    </span>
                  )}
                </div>
              )}

              {isTranscribing && (
                <div className="flex items-center gap-2 border-t border-[#426B50]/30 bg-[#426B50]/10 px-3 py-1 text-[10px] text-[#426B50]">
                  <span className="size-2 rounded-full bg-[#426B50] animate-pulse" />
                  <span>Transcribing with Gemini AI...</span>
                </div>
              )}

              {/* Safety Advisory Banner */}
              <div className="flex items-center gap-1.5 border-t border-[#A9BDA4]/20 bg-[#D2DFCC]/20 px-3 py-1 text-[9px] text-[#4D6453]">
                <AlertCircle className="size-3 shrink-0 text-[#426B50]" />
                <span>Advisory: AI cannot approve payments or place orders autonomously.</span>
              </div>

              {/* Input & Voice Controls */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2 border-t border-[#A9BDA4]/30 p-2.5 bg-[#E3EBDD]"
              >
                <button
                  type="button"
                  onClick={toggleListening}
                  className={`grid size-8 shrink-0 place-items-center rounded-xl border transition-all ${
                    isListening
                      ? "animate-pulse border-red-500 bg-red-100 text-red-600"
                      : "border-[#A9BDA4] bg-[#D2DFCC]/40 text-[#426B50] hover:bg-[#D2DFCC]"
                  }`}
                  title={isListening ? "Listening... click to stop recording" : "Voice input"}
                  aria-label={isListening ? "Listening... click to stop recording" : "Voice input"}
                >
                  {isListening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                </button>

                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={isListening ? "Listening..." : t("askAi")}
                  className="flex-1 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3 py-1.5 text-xs text-[#203E2C] placeholder:text-[#4D6453]/60 focus:border-[#426B50] focus:outline-none"
                />

                <button
                  type="submit"
                  disabled={!input.trim() || busy}
                  className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#426B50] text-[#E3EBDD] hover:bg-[#203E2C] disabled:opacity-40 shadow-sm"
                  aria-label="Send message"
                >
                  <Send className="size-3.5" />
                </button>
              </form>
            </>
          )}
        </aside>
      )}
    </>
  );
}
