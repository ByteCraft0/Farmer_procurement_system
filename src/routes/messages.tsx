import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useRef, useEffect } from "react";
import {
  Send,
  Globe,
  Volume2,
  Mic,
  MicOff,
  RefreshCw,
  CheckCheck,
  Eye,
  EyeOff,
  Sparkles,
  MessageCircle,
} from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { useSession } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { useSpeechRecognition, SPEECH_LANG_MAP } from "@/hooks/useSpeechRecognition";
import {
  fetchConversations,
  fetchMessages,
  sendMessage,
  retryMessageTranslation,
  type Conversation,
  type Message,
} from "@/lib/marketplaceApi";

export const Route = createFileRoute("/messages")({
  head: () => ({
    meta: [
      { title: "Multilingual Buyer-Farmer Messages — AGRONEX" },
      {
        name: "description",
        content: "Chat directly across 11 Indian languages with real-time AI translation.",
      },
    ],
  }),
  component: MessagesPage,
});

function MessagesPage() {
  const { user, loading } = useSession();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeConvoId, setActiveConvoId] = useState<number | null>(null);
  const [inputText, setInputText] = useState("");
  const [showOriginalMap, setShowOriginalMap] = useState<Record<number, boolean>>({});
  const [sending, setSending] = useState(false);
  const [translatingId, setTranslatingId] = useState<number | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const {
    isListening,
    isRecordingFallback,
    isTranscribing,
    recordingSeconds,
    toggleListening: toggleSpeechInput,
  } = useSpeechRecognition({
    language,
    onTranscriptChange: (text, isFinal) => {
      if (isFinal) {
        setInputText((prev) => (prev ? `${prev} ${text}` : text));
      }
    },
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/auth" });
    }
  }, [user, loading, navigate]);

  // Query conversations
  const { data: conversations = [], isLoading: loadingConvos } = useQuery({
    queryKey: ["conversations_list"],
    queryFn: fetchConversations,
    enabled: !!user,
    refetchInterval: 4000,
  });

  // Automatically select first conversation if none selected
  useEffect(() => {
    if (!activeConvoId && conversations.length > 0 && conversations[0]) {
      setActiveConvoId(conversations[0].id);
    }
  }, [conversations, activeConvoId]);

  // Query messages for active conversation
  const { data: messages = [], isLoading: loadingMsgs } = useQuery({
    queryKey: ["conversation_messages", activeConvoId],
    queryFn: () => (activeConvoId ? fetchMessages(activeConvoId) : []),
    enabled: !!activeConvoId,
    refetchInterval: 3000,
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!inputText.trim() || !activeConvoId || sending) return;

    setSending(true);
    const textToSend = inputText.trim();
    setInputText("");

    try {
      await sendMessage({
        conversation_id: activeConvoId,
        text: textToSend,
        sender_language: language,
      });

      queryClient.invalidateQueries({ queryKey: ["conversation_messages", activeConvoId] });
      queryClient.invalidateQueries({ queryKey: ["conversations_list"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSending(false);
    }
  }

  function toggleOriginal(msgId: number) {
    setShowOriginalMap((prev) => ({
      ...prev,
      [msgId]: !prev[msgId],
    }));
  }

  async function handleRetryTranslation(msgId: number) {
    setTranslatingId(msgId);
    try {
      await retryMessageTranslation(msgId, language);
      toast.success("Message re-translated into your preferred language.");
      queryClient.invalidateQueries({ queryKey: ["conversation_messages", activeConvoId] });
    } catch {
      toast.error("Translation retry failed.");
    } finally {
      setTranslatingId(null);
    }
  }

  function speakMessage(text: string) {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[*#_`]/g, "");
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = SPEECH_LANG_MAP[language] || "en-IN";
    window.speechSynthesis.speak(utterance);
  }

  const activeConvo = conversations.find((c) => c.id === activeConvoId);

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <section className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-block rounded-full bg-[#426B50]/10 border border-[#426B50]/20 px-3 py-0.5 text-[11px] font-semibold text-[#426B50] uppercase tracking-wider">
              {t("multilingualChat")}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#203E2C] tracking-tight">
              {t("messages")}
            </h1>
            <p className="text-xs sm:text-sm text-[#4D6453]">{t("tagline")}</p>
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-[#426B50]/10 border border-[#426B50]/20 px-3 py-1.5 text-xs text-[#426B50] font-semibold">
            <Globe className="size-4 shrink-0" />
            <span className="font-mono text-[11px]">{language.toUpperCase()}</span>
          </div>
        </section>

        {/* Messaging Layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 min-h-[560px]">
          {/* Left: Conversations List */}
          <div className="md:col-span-4 rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-4 shadow-sm flex flex-col space-y-3">
            <div className="flex items-center justify-between px-1 pb-2 border-b border-[#A9BDA4]/30">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4D6453]">
                {t("messages")} ({conversations.length})
              </span>
            </div>

            {loadingConvos ? (
              <div className="p-8 text-center text-xs text-[#4D6453] animate-pulse">...</div>
            ) : conversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#4D6453]">{t("noListingsFound")}</div>
            ) : (
              <div className="space-y-1 overflow-y-auto flex-1">
                {conversations.map((c) => {
                  const isSelected = activeConvoId === c.id;
                  return (
                    <div
                      key={c.id}
                      onClick={() => setActiveConvoId(c.id)}
                      className={`cursor-pointer rounded-xl p-3 transition-all ${
                        isSelected
                          ? "bg-[#D2DFCC] border border-[#426B50]/40 shadow-xs"
                          : "border border-transparent hover:bg-[#D2DFCC]/40"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-semibold text-xs text-[#203E2C]">
                          {c.other_user_name}
                        </span>
                        <span className="text-[10px] text-[#4D6453]">
                          {new Date(c.last_message_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[#4D6453]">
                        <span className="capitalize text-[10px] font-mono text-[#426B50]">
                          {c.other_user_role.replace("_", " ")}
                        </span>
                        {Number(c.unread_count) > 0 && (
                          <span className="grid size-4 place-items-center rounded-full bg-[#426B50] text-[#E3EBDD] font-bold text-[9px]">
                            {c.unread_count}
                          </span>
                        )}
                      </div>

                      {c.last_message_preview && (
                        <p className="mt-1 text-[11px] text-[#4D6453] line-clamp-1 italic">
                          "{c.last_message_preview}"
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Active Chat Window */}
          <div className="md:col-span-8 rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/95 flex flex-col shadow-sm overflow-hidden">
            {activeConvo ? (
              <>
                {/* Active Chat Header */}
                <div className="flex items-center justify-between border-b border-[#A9BDA4]/30 p-3.5 bg-[#D2DFCC]/40">
                  <div className="flex items-center gap-2.5">
                    <div className="grid size-8 place-items-center rounded-xl bg-[#426B50] text-[#E3EBDD] font-bold text-sm">
                      {activeConvo.other_user_name[0]?.toUpperCase() || "U"}
                    </div>
                    <div>
                      <h3 className="font-bold text-xs text-[#203E2C]">
                        {activeConvo.other_user_name}
                      </h3>
                      <p className="text-[10px] font-mono uppercase text-[#4D6453]">
                        {activeConvo.other_user_role.replace("_", " ")} • Native:{" "}
                        {activeConvo.other_user_lang?.toUpperCase() || "EN"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 rounded-full bg-[#426B50]/10 border border-[#426B50]/20 px-2.5 py-0.5 text-[10px] font-semibold text-[#426B50]">
                    <Sparkles className="size-3" />
                    <span>Gemini AI {t("multilingualChat")}</span>
                  </div>
                </div>

                {/* Messages Body */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
                  {loadingMsgs ? (
                    <div className="p-8 text-center text-[#4D6453] animate-pulse">...</div>
                  ) : messages.length === 0 ? (
                    <div className="p-12 text-center text-[#4D6453] space-y-2">
                      <MessageCircle className="size-8 mx-auto text-[#426B50]/60" />
                      <p>{t("multilingualChat")}</p>
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isMe = m.sender_id === user?.id;
                      const showOriginal = showOriginalMap[m.id];
                      const displayText =
                        !isMe && m.translated_text && !showOriginal
                          ? m.translated_text
                          : m.original_text;

                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                        >
                          <div
                            className={`max-w-[80%] rounded-2xl px-3.5 py-2 leading-relaxed shadow-xs ${
                              isMe
                                ? "rounded-tr-xs bg-[#426B50] text-[#E3EBDD] font-medium"
                                : "rounded-tl-xs border border-[#A9BDA4]/50 bg-[#D2DFCC]/60 text-[#203E2C]"
                            }`}
                          >
                            <p className="whitespace-pre-wrap">{displayText}</p>
                          </div>

                          {/* Message Footer / Controls */}
                          <div className="mt-0.5 flex items-center gap-2 px-1 text-[10px] text-[#4D6453]">
                            <span>
                              {new Date(m.created_at).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>

                            {/* Audio Listen */}
                            <button
                              onClick={() => speakMessage(displayText)}
                              className="hover:text-[#426B50]"
                              title="Listen"
                            >
                              <Volume2 className="size-3" />
                            </button>

                            {/* AI Translation tag and View Original Toggle */}
                            {!isMe && Boolean(m.is_ai_translated) && (
                              <>
                                <span className="text-[#426B50]">• {t("aiTranslated")}</span>
                                <button
                                  onClick={() => toggleOriginal(m.id)}
                                  className="flex items-center gap-0.5 underline hover:text-[#203E2C]"
                                >
                                  {showOriginal ? (
                                    <>
                                      <Eye className="size-2.5" />
                                      <span>{t("viewTranslation")}</span>
                                    </>
                                  ) : (
                                    <>
                                      <EyeOff className="size-2.5" />
                                      <span>{t("viewOriginal")}</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  onClick={() => handleRetryTranslation(m.id)}
                                  disabled={translatingId === m.id}
                                  className="hover:text-[#426B50]"
                                  title="Re-translate"
                                >
                                  <RefreshCw
                                    className={`size-2.5 ${
                                      translatingId === m.id ? "animate-spin" : ""
                                    }`}
                                  />
                                </button>
                              </>
                            )}

                            {isMe && <CheckCheck className="size-3 text-[#426B50]" />}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Voice Status Indicator */}
                {isListening && (
                  <div className="flex items-center gap-2 border-t border-red-300 bg-red-50 px-4 py-1 text-[11px] text-red-700">
                    <span className="size-2 rounded-full bg-red-500 animate-ping" />
                    <span>
                      {isRecordingFallback
                        ? `Recording (${recordingSeconds}s)... Tap mic to transcribe`
                        : "Listening continuously... (Speak in your preferred language)"}
                    </span>
                  </div>
                )}

                {isTranscribing && (
                  <div className="flex items-center gap-2 border-t border-[#426B50]/30 bg-[#426B50]/10 px-4 py-1 text-[11px] text-[#426B50]">
                    <span className="size-2 rounded-full bg-[#426B50] animate-pulse" />
                    <span>Transcribing with Gemini AI...</span>
                  </div>
                )}

                {/* Input Controls */}
                <form
                  onSubmit={handleSendMessage}
                  className="flex items-center gap-2 border-t border-[#A9BDA4]/30 p-2.5 bg-[#E3EBDD]"
                >
                  <button
                    type="button"
                    onClick={toggleSpeechInput}
                    className={`grid size-9 shrink-0 place-items-center rounded-xl border transition-all ${
                      isListening
                        ? "animate-pulse border-red-500 bg-red-100 text-red-600"
                        : "border-[#A9BDA4] bg-[#D2DFCC]/40 text-[#426B50] hover:bg-[#D2DFCC]"
                    }`}
                    title={isListening ? "Listening... click to stop" : "Voice input"}
                  >
                    {isListening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                  </button>

                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={
                      isListening
                        ? "Listening to speech..."
                        : `Type message in your language (auto-translated for ${activeConvo.other_user_name})...`
                    }
                    className="flex-1 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] placeholder:text-[#4D6453]/60 focus:border-[#426B50] focus:outline-none"
                  />

                  <button
                    type="submit"
                    disabled={!inputText.trim() || sending}
                    className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#426B50] text-[#E3EBDD] hover:bg-[#203E2C] disabled:opacity-40 shadow-sm"
                  >
                    <Send className="size-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex h-full items-center justify-center p-12 text-center text-xs text-[#4D6453]">
                {t("messages")}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
