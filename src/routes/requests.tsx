import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Check, X, ArrowLeftRight, MessageSquare, Sparkles, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { useSession } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import {
  fetchRequests,
  fetchRequestDetail,
  submitCounterOffer,
  acceptOffer,
  rejectOffer,
  type PurchaseRequest,
} from "@/lib/marketplaceApi";
import { triggerCelebrationBurst } from "@/lib/motion";

export const Route = createFileRoute("/requests")({
  head: () => ({
    meta: [
      { title: "Purchase Requests & Negotiations — AGRONEX" },
      {
        name: "description",
        content: "Review, counteroffer, and confirm direct agricultural purchase requests.",
      },
    ],
  }),
  component: RequestsPage,
});

function RequestsPage() {
  const { user } = useSession();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const [showCounterModal, setShowCounterModal] = useState(false);
  const [counterPrice, setCounterPrice] = useState("");
  const [counterQty, setCounterQty] = useState("");
  const [counterNotes, setCounterNotes] = useState("");
  const [acting, setActing] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["purchase_requests"],
    queryFn: fetchRequests,
    enabled: !!user,
    refetchInterval: 5000,
  });

  const { data: activeDetail } = useQuery({
    queryKey: ["request_detail", selectedRequestId],
    queryFn: () => (selectedRequestId ? fetchRequestDetail(selectedRequestId) : null),
    enabled: !!selectedRequestId,
  });

  async function handleAccept(reqId: number) {
    if (
      !confirm(
        "Are you sure you want to accept this offer? An official order will be generated and inventory will be reserved.",
      )
    ) {
      return;
    }
    setActing(true);
    try {
      const res = await acceptOffer(reqId);
      toast.success(res.message || "Offer accepted! Order generated.");
      triggerCelebrationBurst();
      queryClient.invalidateQueries({ queryKey: ["purchase_requests"] });
      queryClient.invalidateQueries({ queryKey: ["request_detail", reqId] });
      navigate({ to: "/orders" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to accept offer");
    } finally {
      setActing(false);
    }
  }

  async function handleReject(reqId: number) {
    const reason = prompt("Enter a reason for declining this request (optional):");
    if (reason === null) return;

    setActing(true);
    try {
      await rejectOffer(reqId, reason);
      toast.success("Request has been declined.");
      queryClient.invalidateQueries({ queryKey: ["purchase_requests"] });
      queryClient.invalidateQueries({ queryKey: ["request_detail", reqId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to decline request");
    } finally {
      setActing(false);
    }
  }

  async function handleCounterSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRequestId) return;

    setActing(true);
    try {
      await submitCounterOffer(selectedRequestId, {
        counter_price: parseFloat(counterPrice),
        counter_quantity: parseFloat(counterQty),
        notes: counterNotes.trim() || undefined,
      });

      toast.success("Counteroffer submitted successfully!");
      setShowCounterModal(false);
      queryClient.invalidateQueries({ queryKey: ["purchase_requests"] });
      queryClient.invalidateQueries({ queryKey: ["request_detail", selectedRequestId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit counteroffer");
    } finally {
      setActing(false);
    }
  }

  async function summarizeWithAi(req: PurchaseRequest) {
    setSummarizing(true);
    try {
      const response = await fetch("http://localhost:5000/api/ai/summarize-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: req, language }),
      });
      const data = await response.json();
      setAiSummary(data.reply);
    } catch {
      toast.error("Could not generate AI summary at this moment.");
    } finally {
      setSummarizing(false);
    }
  }

  function openCounter(req: PurchaseRequest) {
    setSelectedRequestId(req.id);
    setCounterPrice(String(req.counter_price || req.offered_price));
    setCounterQty(String(req.counter_quantity || req.quantity));
    setCounterNotes("");
    setShowCounterModal(true);
  }

  const isFarmer = user?.role === "farmer";

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <section className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-6 sm:p-8 shadow-sm">
          <span className="inline-block rounded-full bg-[#426B50]/10 border border-[#426B50]/20 px-3 py-0.5 text-[11px] font-semibold text-[#426B50] uppercase tracking-wider">
            {t("negotiations")}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#203E2C] tracking-tight mt-1">
            {t("offersAndRequests")}
          </h1>
          <p className="text-xs sm:text-sm text-[#4D6453] mt-1 max-w-2xl">
            {t("buyerSectionDesc")}
          </p>
        </section>

        {/* Requests List */}
        {isLoading ? (
          <div className="flex h-48 items-center justify-center rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90">
            <span className="text-xs text-[#4D6453] animate-pulse">...</span>
          </div>
        ) : requests.length === 0 ? (
          <div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-12 text-center space-y-3">
            <span className="text-4xl">🤝</span>
            <h3 className="text-lg font-bold text-[#203E2C]">{t("noListingsFound")}</h3>
            <p className="text-xs text-[#4D6453] max-w-md mx-auto">
              {isFarmer ? t("producerSectionDesc") : t("buyerSectionDesc")}
            </p>
            {!isFarmer && (
              <Link
                to="/marketplace"
                className="inline-block rounded-xl bg-[#426B50] px-4 py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm"
              >
                {t("browseMarket")}
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left list of requests */}
            <div className="lg:col-span-5 space-y-3">
              {requests.map((r) => {
                const isSelected = selectedRequestId === r.id;
                const canAct =
                  !["accepted", "rejected", "cancelled", "order_created"].includes(r.status) &&
                  ((isFarmer && r.last_counter_by === "buyer") ||
                    (!isFarmer && r.last_counter_by === "farmer"));

                return (
                  <div
                    key={r.id}
                    onClick={() => {
                      setSelectedRequestId(r.id);
                      setAiSummary(null);
                    }}
                    className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                      isSelected
                        ? "border-[#426B50] bg-[#E3EBDD] shadow-md ring-1 ring-[#426B50]"
                        : "border-[#A9BDA4]/60 bg-[#E3EBDD]/80 hover:bg-[#E3EBDD] hover:border-[#426B50]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-mono text-[10px] text-[#4D6453]">
                        {r.request_number}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          r.status === "order_created" || r.status === "accepted"
                            ? "bg-emerald-500/15 text-emerald-800 border border-emerald-500/30"
                            : r.status === "rejected" || r.status === "cancelled"
                              ? "bg-red-500/15 text-red-800 border border-red-500/30"
                              : "bg-[#426B50]/15 text-[#426B50] border border-[#426B50]/30"
                        }`}
                      >
                        {r.status.replace("_", " ")}
                      </span>
                    </div>

                    <h4 className="text-base font-bold text-[#203E2C]">{r.crop_name}</h4>

                    <div className="mt-1 flex items-baseline justify-between text-xs">
                      <div>
                        <span className="text-[#4D6453]">{t("offeredPrice")}: </span>
                        <span className="font-bold text-[#426B50]">
                          ₹{Number(r.counter_price || r.offered_price).toLocaleString("en-IN")}/
                          {r.unit}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#4D6453]">{t("quantity")}: </span>
                        <span className="font-semibold text-[#203E2C]">
                          {r.counter_quantity || r.quantity} {r.unit}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#4D6453] border-t border-[#A9BDA4]/30 pt-1.5">
                      <span>
                        {isFarmer
                          ? `${t("individualBuyer")}: ${r.buyer_name}`
                          : `${t("farmer")}: ${r.farmer_name}`}
                      </span>
                      <span>Total: ₹{Number(r.total_amount).toLocaleString("en-IN")}</span>
                    </div>

                    {canAct && (
                      <div className="mt-2 flex items-center gap-1.5 text-[10px] font-semibold text-[#426B50]">
                        <span className="size-2 rounded-full bg-[#426B50] animate-ping" />
                        <span>{t("incomingRequests")}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Right detail & negotiation history panel */}
            <div className="lg:col-span-7">
              {activeDetail?.request ? (
                <div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/95 p-6 space-y-4 shadow-sm">
                  {/* Title & Status */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#A9BDA4]/30 pb-3">
                    <div>
                      <span className="font-mono text-[10px] text-[#426B50] uppercase">
                        {activeDetail.request.request_number}
                      </span>
                      <h3 className="text-xl font-bold text-[#203E2C]">
                        {activeDetail.request.crop_name}
                      </h3>
                    </div>

                    <button
                      onClick={() => summarizeWithAi(activeDetail.request)}
                      disabled={summarizing}
                      className="flex items-center gap-1.5 rounded-xl border border-[#426B50]/30 bg-[#426B50]/10 px-3 py-1.5 text-xs text-[#426B50] hover:bg-[#426B50]/20 font-semibold transition-colors"
                    >
                      <Sparkles className="size-3.5" />
                      <span>{summarizing ? "..." : t("aiAssistant")}</span>
                    </button>
                  </div>

                  {/* AI Summary Box */}
                  {aiSummary && (
                    <div className="rounded-xl border border-[#426B50]/30 bg-[#426B50]/10 p-3.5 text-xs text-[#203E2C] space-y-1">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#426B50] font-bold">
                        <Sparkles className="size-3" />
                        <span>{t("aiAssistant")}</span>
                      </div>
                      <p className="whitespace-pre-wrap leading-relaxed">{aiSummary}</p>
                    </div>
                  )}

                  {/* Negotiation Commercial Terms Overview */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-xl bg-[#D2DFCC]/40 p-3 text-xs border border-[#A9BDA4]/40 text-center">
                    <div>
                      <span className="block text-[10px] text-[#4D6453] uppercase font-mono">
                        {t("offeredPrice")}
                      </span>
                      <span className="font-bold text-[#426B50] text-sm">
                        ₹{activeDetail.request.counter_price || activeDetail.request.offered_price}/
                        {activeDetail.request.unit}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#4D6453] uppercase font-mono">
                        {t("quantity")}
                      </span>
                      <span className="font-semibold text-[#203E2C] text-sm">
                        {activeDetail.request.counter_quantity || activeDetail.request.quantity}{" "}
                        {activeDetail.request.unit}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#4D6453] uppercase font-mono">
                        {t("deliveryMode")}
                      </span>
                      <span className="font-semibold text-[#203E2C] capitalize text-sm">
                        {activeDetail.request.delivery_mode === "pickup"
                          ? t("pickup")
                          : t("delivery")}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#4D6453] uppercase font-mono">
                        {t("estimatedTotal")}
                      </span>
                      <span className="font-bold text-[#426B50] text-sm">
                        ₹
                        {(
                          (activeDetail.request.counter_quantity || activeDetail.request.quantity) *
                          (activeDetail.request.counter_price || activeDetail.request.offered_price)
                        ).toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>

                  {/* Notes & Counterparty */}
                  <div className="space-y-1.5 text-xs text-[#4D6453]">
                    <div>
                      <span className="font-semibold text-[#203E2C]">{t("individualBuyer")}: </span>
                      <span>
                        {activeDetail.request.buyer_name} (
                        {activeDetail.request.buyer_phone || "Verified Buyer"})
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-[#203E2C]">{t("farmer")}: </span>
                      <span>
                        {activeDetail.request.farmer_name} ({activeDetail.request.farmer_code})
                      </span>
                    </div>
                    {activeDetail.request.buyer_notes && (
                      <div>
                        <span className="font-semibold text-[#203E2C]">{t("description")}: </span>
                        <span>"{activeDetail.request.buyer_notes}"</span>
                      </div>
                    )}
                  </div>

                  {/* Step Negotiation Timeline */}
                  <div className="space-y-2.5 pt-3 border-t border-[#A9BDA4]/30">
                    <h4 className="font-mono text-xs uppercase tracking-wider text-[#4D6453]">
                      {t("negotiations")} ({activeDetail.history.length})
                    </h4>

                    <div className="space-y-2">
                      {activeDetail.history.map((step) => (
                        <div
                          key={step.id}
                          className="flex items-start gap-2.5 rounded-xl border border-[#A9BDA4]/30 bg-[#D2DFCC]/30 p-2.5 text-xs"
                        >
                          <div className="grid size-6 place-items-center rounded-full bg-[#E3EBDD] text-[#426B50] shrink-0 font-mono text-[10px]">
                            {step.actor_role === "farmer" ? "👨‍🌾" : "🛒"}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-[#203E2C]">
                                {step.actor_name} ({step.actor_role})
                              </span>
                              <span className="text-[10px] text-[#4D6453]">
                                {new Date(step.created_at).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-baseline gap-2">
                              <span className="font-bold text-[#426B50]">
                                ₹{step.proposed_price}/unit
                              </span>
                              <span className="text-[#4D6453]">
                                for {step.proposed_quantity} units
                              </span>
                              <span className="rounded bg-[#E3EBDD] px-1.5 py-0.2 text-[9px] uppercase font-mono text-[#203E2C]">
                                {step.action}
                              </span>
                            </div>
                            {step.notes && (
                              <p className="mt-0.5 text-[11px] text-[#4D6453] italic">
                                "{step.notes}"
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Action Buttons if can negotiate */}
                  {!["accepted", "rejected", "cancelled", "order_created"].includes(
                    activeDetail.request.status,
                  ) && (
                    <div className="flex flex-wrap gap-2.5 pt-3 border-t border-[#A9BDA4]/30">
                      <button
                        onClick={() => handleAccept(activeDetail.request.id)}
                        disabled={acting}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-[#426B50] py-2.5 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm disabled:opacity-50 transition-all"
                      >
                        <Check className="size-4" />
                        <span>{t("acceptOffer")}</span>
                      </button>

                      <button
                        onClick={() => openCounter(activeDetail.request)}
                        disabled={acting}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-[#426B50] bg-[#426B50]/10 py-2.5 text-xs font-semibold text-[#426B50] hover:bg-[#426B50]/20 disabled:opacity-50 transition-all"
                      >
                        <ArrowLeftRight className="size-4" />
                        <span>{t("counterOffer")}</span>
                      </button>

                      <button
                        onClick={() => handleReject(activeDetail.request.id)}
                        disabled={acting}
                        className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-500/20 disabled:opacity-50 transition-colors"
                        title={t("declineOffer")}
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  )}

                  {/* Order Created Banner */}
                  {(activeDetail.request.status === "order_created" ||
                    activeDetail.request.status === "accepted") && (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <ShieldCheck className="size-5 text-emerald-700" />
                        <div>
                          <h5 className="font-semibold text-emerald-800 text-xs">
                            {t("orderStatus")}: {t("confirmed")}
                          </h5>
                          <p className="text-[11px] text-emerald-700">{t("trackDeliveries")}</p>
                        </div>
                      </div>
                      <Link
                        to="/orders"
                        className="rounded-xl bg-[#426B50] px-3 py-1.5 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C]"
                      >
                        {t("myOrders")}
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex h-64 items-center justify-center rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 text-[#4D6453] text-xs">
                  {t("negotiations")}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Counteroffer Modal */}
      {showCounterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#203E2C]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#A9BDA4] bg-[#E3EBDD] p-6 shadow-2xl text-[#203E2C]">
            <h3 className="text-xl font-bold text-[#203E2C]">{t("counterOffer")}</h3>
            <p className="text-xs text-[#4D6453] mt-0.5">{t("proposeOffer")}</p>

            <form onSubmit={handleCounterSubmit} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                  {t("offeredPrice")} (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={counterPrice}
                  onChange={(e) => setCounterPrice(e.target.value)}
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                  {t("quantity")} *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={counterQty}
                  onChange={(e) => setCounterQty(e.target.value)}
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                  {t("description")}
                </label>
                <textarea
                  rows={2}
                  value={counterNotes}
                  onChange={(e) => setCounterNotes(e.target.value)}
                  placeholder="e.g. Can do ₹2,750 if pickup is arranged by Wednesday."
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCounterModal(false)}
                  className="w-1/3 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 py-2 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC]"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={acting}
                  className="w-2/3 rounded-xl bg-[#426B50] py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm disabled:opacity-50"
                >
                  {acting ? "..." : t("submitOffer")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
