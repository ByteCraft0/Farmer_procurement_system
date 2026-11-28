import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Building2,
  Plus,
  Send,
  TrendingUp,
  Users,
  DollarSign,
  Package,
  FileSpreadsheet,
  X,
  Repeat,
} from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { useSession } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import {
  fetchEnterpriseRequirements,
  fetchMyEnterpriseRequirements,
  publishEnterpriseRequirement,
  submitQuotation,
  fetchEnterpriseSummary,
  repeatEnterpriseOrder,
  type EnterpriseRequirement,
} from "@/lib/marketplaceApi";
import { triggerCelebrationBurst } from "@/lib/motion";

export const Route = createFileRoute("/enterprise")({
  head: () => ({
    meta: [
      { title: "Enterprise Bulk Sourcing & Procurement — AGRONEX" },
      {
        name: "description",
        content:
          "Commercial crop sourcing, bulk requirements, supplier discovery, and procurement records.",
      },
    ],
  }),
  component: EnterprisePage,
});

function EnterprisePage() {
  const { user } = useSession();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const isEnterprise = user?.role === "enterprise_buyer";
  const isFarmer = user?.role === "farmer";

  // Tab state
  const [activeTab, setActiveTab] = useState<"requirements" | "summary" | "my_demands">(
    "requirements",
  );

  // Publish requirement modal
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [cropName, setCropName] = useState("");
  const [category, setCategory] = useState("grains");
  const [requiredQty, setRequiredQty] = useState("");
  const [unit, setUnit] = useState("quintal");
  const [targetPrice, setTargetPrice] = useState("");
  const [specs, setSpecs] = useState("");
  const [location, setLocation] = useState("");
  const [deadline, setDeadline] = useState("");
  const [publishing, setPublishing] = useState(false);

  // Quote modal (for farmers)
  const [selectedReq, setSelectedReq] = useState<EnterpriseRequirement | null>(null);
  const [quoteQty, setQuoteQty] = useState("");
  const [quotePrice, setQuotePrice] = useState("");
  const [quoteDate, setQuoteDate] = useState("");
  const [quoteNotes, setQuoteNotes] = useState("");
  const [quoting, setQuoting] = useState(false);

  // Query open requirements
  const { data: openRequirements = [], isLoading: loadingReqs } = useQuery({
    queryKey: ["open_enterprise_requirements"],
    queryFn: fetchEnterpriseRequirements,
  });

  // Query enterprise summary
  const { data: summaryData } = useQuery({
    queryKey: ["enterprise_summary"],
    queryFn: fetchEnterpriseSummary,
    enabled: isEnterprise,
  });

  // Query my requirements (enterprise buyer)
  const { data: myRequirements = [] } = useQuery({
    queryKey: ["my_enterprise_requirements"],
    queryFn: fetchMyEnterpriseRequirements,
    enabled: isEnterprise,
  });

  async function handlePublishRequirement(e: React.FormEvent) {
    e.preventDefault();
    if (!cropName.trim() || !requiredQty || !location.trim()) {
      toast.error(t("cropName") + ", " + t("quantity") + ", " + t("location"));
      return;
    }

    setPublishing(true);
    try {
      await publishEnterpriseRequirement({
        crop_name: cropName.trim(),
        category,
        required_quantity: parseFloat(requiredQty),
        unit,
        target_price: targetPrice ? parseFloat(targetPrice) : undefined,
        quality_specifications: specs.trim() || undefined,
        delivery_location: location.trim(),
        delivery_deadline: deadline || undefined,
      });

      toast.success(t("publishCrop"));
      triggerCelebrationBurst();
      setShowPublishModal(false);
      setCropName("");
      setRequiredQty("");
      setTargetPrice("");
      setSpecs("");
      setLocation("");
      queryClient.invalidateQueries({ queryKey: ["open_enterprise_requirements"] });
      queryClient.invalidateQueries({ queryKey: ["my_enterprise_requirements"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to publish requirement");
    } finally {
      setPublishing(false);
    }
  }

  async function handleQuoteSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedReq) return;

    setQuoting(true);
    try {
      await submitQuotation(selectedReq.id, {
        offered_quantity: parseFloat(quoteQty),
        offered_price: parseFloat(quotePrice),
        available_date: quoteDate || undefined,
        notes: quoteNotes.trim() || undefined,
      });

      toast.success(t("submitOffer"));
      triggerCelebrationBurst();
      setSelectedReq(null);
      setQuoteQty("");
      setQuotePrice("");
      setQuoteNotes("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit quotation");
    } finally {
      setQuoting(false);
    }
  }

  async function handleRepeatOrder(orderId: number) {
    try {
      const res = await repeatEnterpriseOrder(orderId);
      toast.success(res.message);
      navigate({ to: res.type === "request" ? "/requests" : "/enterprise" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not repeat order");
    }
  }

  function downloadCsv() {
    const token = localStorage.getItem("agronex_token");
    window.open(
      `http://localhost:5000/api/enterprise/export-orders?format=csv&token=${token}`,
      "_blank",
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <section className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-block rounded-full bg-[#426B50]/10 border border-[#426B50]/20 px-3 py-0.5 text-[11px] font-semibold text-[#426B50] uppercase tracking-wider">
              {t("enterprise")}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#203E2C] tracking-tight">
              {t("enterpriseSourcing")}
            </h1>
            <p className="text-xs sm:text-sm text-[#4D6453] max-w-xl">
              {t("enterpriseSectionDesc")}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {isEnterprise && (
              <>
                <button
                  onClick={downloadCsv}
                  className="flex items-center gap-1.5 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 px-3.5 py-2 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC] transition-colors"
                >
                  <FileSpreadsheet className="size-3.5 text-[#426B50]" />
                  <span>Export CSV</span>
                </button>
                <button
                  onClick={() => setShowPublishModal(true)}
                  className="flex items-center gap-1.5 rounded-xl bg-[#426B50] px-4 py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm transition-all"
                >
                  <Plus className="size-4" />
                  <span>{t("publishCrop")}</span>
                </button>
              </>
            )}
          </div>
        </section>

        {/* Enterprise Analytics Metrics (Visible to Enterprise Buyer) */}
        {isEnterprise && summaryData?.metrics && (
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-4 space-y-0.5">
              <span className="text-[10px] font-mono uppercase text-[#4D6453] flex items-center gap-1.5">
                <DollarSign className="size-3 text-[#426B50]" /> {t("estimatedTotal")}
              </span>
              <p className="text-2xl font-bold text-[#426B50]">
                ₹{Number(summaryData.metrics.total_spend).toLocaleString("en-IN")}
              </p>
              <span className="text-[10px] text-[#4D6453]">{t("settledComplete")}</span>
            </div>

            <div className="rounded-xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-4 space-y-0.5">
              <span className="text-[10px] font-mono uppercase text-[#4D6453] flex items-center gap-1.5">
                <Package className="size-3 text-[#426B50]" /> {t("totalQuantity")}
              </span>
              <p className="text-2xl font-bold text-[#203E2C]">
                {Number(summaryData.metrics.total_volume).toLocaleString("en-IN")}
              </p>
              <span className="text-[10px] text-[#4D6453]">{t("unitQuintal")}</span>
            </div>

            <div className="rounded-xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-4 space-y-0.5">
              <span className="text-[10px] font-mono uppercase text-[#4D6453] flex items-center gap-1.5">
                <TrendingUp className="size-3 text-[#426B50]" /> {t("orders")}
              </span>
              <p className="text-2xl font-bold text-[#203E2C]">
                {summaryData.metrics.total_orders}
              </p>
              <span className="text-[10px] text-[#4D6453]">{t("completed")}</span>
            </div>

            <div className="rounded-xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-4 space-y-0.5">
              <span className="text-[10px] font-mono uppercase text-[#4D6453] flex items-center gap-1.5">
                <Users className="size-3 text-[#426B50]" /> {t("farmer")}
              </span>
              <p className="text-2xl font-bold text-[#203E2C]">
                {summaryData.metrics.total_suppliers}
              </p>
              <span className="text-[10px] text-[#4D6453]">{t("farmer")}</span>
            </div>
          </section>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-[#A9BDA4]/40 gap-4 text-xs font-semibold uppercase tracking-wider">
          <button
            onClick={() => setActiveTab("requirements")}
            className={`pb-2.5 transition-colors ${
              activeTab === "requirements"
                ? "border-b-2 border-[#426B50] text-[#426B50]"
                : "text-[#4D6453] hover:text-[#203E2C]"
            }`}
          >
            {t("enterpriseSectionTitle")} ({openRequirements.length})
          </button>
          {isEnterprise && (
            <>
              <button
                onClick={() => setActiveTab("my_demands")}
                className={`pb-2.5 transition-colors ${
                  activeTab === "my_demands"
                    ? "border-b-2 border-[#426B50] text-[#426B50]"
                    : "text-[#4D6453] hover:text-[#203E2C]"
                }`}
              >
                {t("cropListingsTitle")} ({myRequirements.length})
              </button>
              <button
                onClick={() => setActiveTab("summary")}
                className={`pb-2.5 transition-colors ${
                  activeTab === "summary"
                    ? "border-b-2 border-[#426B50] text-[#426B50]"
                    : "text-[#4D6453] hover:text-[#203E2C]"
                }`}
              >
                {t("procurementRecords")}
              </button>
            </>
          )}
        </div>

        {/* Tab 1: Open Bulk Requirements */}
        {activeTab === "requirements" && (
          <div className="space-y-4">
            {openRequirements.length === 0 ? (
              <div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-12 text-center text-[#4D6453] text-xs">
                {t("noListingsFound")}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {openRequirements.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/95 p-5 shadow-sm hover:shadow-md hover:border-[#426B50]/40 transition-all flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="rounded-full bg-[#426B50]/10 border border-[#426B50]/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#426B50]">
                          {req.category}
                        </span>
                        <span className="rounded-full bg-[#B7C9AE]/40 border border-[#89A383]/40 px-2 py-0.5 text-[10px] font-semibold text-[#203E2C]">
                          {req.quotes_count || 0} {t("quotationsRequests")}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-[#203E2C]">{req.crop_name}</h3>
                      <p className="text-xs text-[#4D6453] mt-0.5">
                        {req.company_name || "Enterprise"} ({req.business_type})
                      </p>

                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#D2DFCC]/40 p-2.5 text-xs border border-[#A9BDA4]/40">
                        <div>
                          <span className="block text-[10px] uppercase font-mono text-[#4D6453]">
                            {t("quantity")}
                          </span>
                          <span className="font-bold text-[#203E2C] text-sm">
                            {Number(req.required_quantity).toLocaleString("en-IN")} {req.unit}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase font-mono text-[#4D6453]">
                            {t("askingPrice")}
                          </span>
                          <span className="font-bold text-[#426B50] text-sm">
                            {req.target_price
                              ? `₹${req.target_price}/${req.unit}`
                              : t("negotiatePrice")}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2.5 text-xs text-[#4D6453] space-y-1">
                        <div>
                          <span className="font-semibold text-[#203E2C]">{t("location")}: </span>
                          <span>{req.delivery_location}</span>
                        </div>
                        {req.quality_specifications && (
                          <div>
                            <span className="font-semibold text-[#203E2C]">
                              {t("description")}:{" "}
                            </span>
                            <span>{req.quality_specifications}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action button: Farmer quotes */}
                    <div className="pt-3 border-t border-[#A9BDA4]/30 flex justify-end">
                      {isFarmer ? (
                        <button
                          onClick={() => {
                            setSelectedReq(req);
                            setQuotePrice(String(req.target_price || ""));
                            setQuoteQty(String(Math.min(req.required_quantity, 100)));
                          }}
                          className="flex items-center gap-1.5 rounded-xl bg-[#426B50] px-3.5 py-1.5 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm transition-all"
                        >
                          <Send className="size-3.5" />
                          <span>{t("submitOffer")}</span>
                        </button>
                      ) : (
                        <span className="text-[10px] font-mono text-[#4D6453]">
                          {t("farmerHub")}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: My Published Demands (Enterprise) */}
        {activeTab === "my_demands" && isEnterprise && (
          <div className="space-y-3">
            {myRequirements.length === 0 ? (
              <div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-12 text-center text-[#4D6453] text-xs">
                {t("noListingsFound")}
              </div>
            ) : (
              <div className="space-y-3">
                {myRequirements.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/95 p-5 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-lg font-bold text-[#203E2C]">{r.crop_name}</h4>
                        <span className="rounded-full bg-[#426B50]/10 border border-[#426B50]/20 px-2 py-0.5 text-[10px] font-mono text-[#426B50] uppercase">
                          {r.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#4D6453] mt-0.5">
                        {t("quantity")}:{" "}
                        <span className="text-[#203E2C] font-semibold">
                          {r.required_quantity} {r.unit}
                        </span>{" "}
                        • {t("location")}: {r.delivery_location} • {t("askingPrice")}: ₹
                        {r.target_price || "Negotiable"}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="rounded-xl bg-[#B7C9AE]/40 border border-[#89A383]/40 px-3 py-1.5 text-xs font-mono text-[#203E2C]">
                        {r.quotes_count || 0} {t("quotationsRequests")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Summary & Analytics */}
        {activeTab === "summary" && isEnterprise && summaryData && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Top Crops */}
            <div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-5 space-y-3">
              <h4 className="text-lg font-bold text-[#203E2C]">{t("cropListingsTitle")}</h4>
              <div className="space-y-2">
                {summaryData.topCrops.map((c, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-xl bg-[#D2DFCC]/40 p-3 text-xs border border-[#A9BDA4]/40"
                  >
                    <div>
                      <span className="font-semibold text-[#203E2C] text-sm">{c.crop_name}</span>
                      <p className="text-[10px] text-[#4D6453]">
                        {c.orders_count} {t("orders")}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-[#426B50]">
                        ₹{Number(c.spend).toLocaleString("en-IN")}
                      </span>
                      <p className="text-[10px] text-[#4D6453]">
                        {c.volume} {t("unitQuintal")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Repeat Orders */}
            <div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-5 space-y-3">
              <h4 className="text-lg font-bold text-[#203E2C]">{t("orders")}</h4>
              <p className="text-xs text-[#4D6453]">{t("trackDeliveries")}</p>
              <div className="space-y-2">
                {summaryData.recentOrders.slice(0, 4).map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between rounded-xl bg-[#D2DFCC]/40 p-2.5 text-xs border border-[#A9BDA4]/40"
                  >
                    <div>
                      <span className="font-semibold text-[#203E2C]">{o.crop_name}</span>
                      <p className="text-[10px] text-[#4D6453]">
                        {o.quantity} {o.unit} from {o.farmer_name}
                      </p>
                    </div>
                    <button
                      onClick={() => handleRepeatOrder(o.id)}
                      className="flex items-center gap-1 rounded-lg bg-[#426B50] px-3 py-1 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm"
                    >
                      <Repeat className="size-3" />
                      <span>{t("buyNow")}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Publish Bulk Requirement Modal */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#203E2C]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-[#A9BDA4] bg-[#E3EBDD] p-6 shadow-2xl text-[#203E2C]">
            <div className="flex items-center justify-between border-b border-[#A9BDA4]/40 pb-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#426B50]">
                  {t("enterprise")}
                </span>
                <h3 className="text-xl font-bold text-[#203E2C]">{t("publishCrop")}</h3>
              </div>
              <button
                onClick={() => setShowPublishModal(false)}
                className="rounded-lg p-1 text-[#4D6453] hover:bg-[#D2DFCC] hover:text-[#203E2C]"
              >
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handlePublishRequirement} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                  {t("cropName")} *
                </label>
                <input
                  type="text"
                  required
                  value={cropName}
                  onChange={(e) => setCropName(e.target.value)}
                  placeholder="e.g. Wheat Sharbati, Paddy Basmati, Soya, Mustard"
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                    {t("quantity")} *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    value={requiredQty}
                    onChange={(e) => setRequiredQty(e.target.value)}
                    placeholder="e.g. 500"
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                    {t("askingPrice")} (₹/unit)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={targetPrice}
                    onChange={(e) => setTargetPrice(e.target.value)}
                    placeholder="e.g. 3200"
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                  {t("location")} *
                </label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Central Warehouse, Mandi Road, Indore"
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                  {t("description")}
                </label>
                <textarea
                  rows={2}
                  value={specs}
                  onChange={(e) => setSpecs(e.target.value)}
                  placeholder="e.g. Moisture content strictly below 12%, cleaned & sorted."
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPublishModal(false)}
                  className="w-1/3 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 py-2 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC]"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="w-2/3 rounded-xl bg-[#426B50] py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm disabled:opacity-50"
                >
                  {publishing ? "..." : t("publishCrop")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submit Farmer Quotation Modal */}
      {selectedReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#203E2C]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#A9BDA4] bg-[#E3EBDD] p-6 shadow-2xl text-[#203E2C]">
            <h3 className="text-xl font-bold text-[#203E2C]">{t("submitOffer")}</h3>
            <p className="text-xs text-[#4D6453] mt-0.5">
              {selectedReq.crop_name} ({selectedReq.required_quantity} {selectedReq.unit})
            </p>

            <form onSubmit={handleQuoteSubmit} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                  {t("quantity")} ({selectedReq.unit}) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={quoteQty}
                  onChange={(e) => setQuoteQty(e.target.value)}
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                  {t("offeredPrice")} (₹ / {selectedReq.unit}) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={quotePrice}
                  onChange={(e) => setQuotePrice(e.target.value)}
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                  {t("description")}
                </label>
                <textarea
                  rows={2}
                  value={quoteNotes}
                  onChange={(e) => setQuoteNotes(e.target.value)}
                  placeholder="e.g. Standard 50kg jute bags, tested 11% moisture."
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedReq(null)}
                  className="w-1/3 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 py-2 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC]"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={quoting}
                  className="w-2/3 rounded-xl bg-[#426B50] py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm disabled:opacity-50"
                >
                  {quoting ? "..." : t("submitOffer")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
