import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Store,
  Building2,
  Calendar,
  ArrowRight,
  Leaf,
  ChevronDown,
  ChevronUp,
  Clock,
  CheckCircle2,
  ShieldCheck,
  TrendingUp,
  Truck,
  MessageCircle,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useSession } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { fetchQueueOverview, formatToken } from "@/lib/queue";
import { fetchListings } from "@/lib/marketplaceApi";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const { user } = useSession();
  const { t } = useLanguage();
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Fetch Live Queue Data
  const queueQuery = useQuery({
    queryKey: ["queue-overview"],
    queryFn: () => fetchQueueOverview(),
    refetchInterval: 5000,
  });

  // Fetch Marketplace Preview Listings (Top 4)
  const listingsQuery = useQuery({
    queryKey: ["marketplace-preview-home"],
    queryFn: () => fetchListings({ limit: 4 }),
  });

  const queueData = queueQuery.data || [];
  const primaryCentre = queueData[0];
  const nextReset = primaryCentre?.next_cycle_reset
    ? new Date(primaryCentre.next_cycle_reset).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "3 Days (Asia/Kolkata)";

  const previewListings = listingsQuery.data?.listings?.slice(0, 4) || [];

  return (
    <AppShell>
      <div className="space-y-10 sm:space-y-12">
        {/* ==============================================================
            SECTION 1: COMPACT HERO WITH BOTANICAL LANDSCAPE
            ============================================================== */}
        <section className="relative overflow-hidden rounded-3xl border border-[#A9BDA4] bg-[#203E2C] text-white shadow-xl">
          {/* Background Agricultural Landscape Image */}
          <div className="absolute inset-0 z-0 opacity-40">
            <img
              src="/images/hero/agricultural-landscape.svg"
              alt="Indian agricultural landscape with lush fields"
              className="h-full w-full object-cover"
              loading="eager"
            />
          </div>
          {/* Subtle Botanical Gradient Overlay for High Contrast Text */}
          <div className="absolute inset-0 z-0 bg-gradient-to-r from-[#203E2C] via-[#203E2C]/90 to-[#203E2C]/40" />

          <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-14 max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#89A383]/40 bg-[#2A4E39]/80 px-3.5 py-1 text-xs font-medium text-[#B7C9AE]">
              <Leaf className="size-3.5 text-[#B7C9AE]" />
              <span>
                {t("appName")} • {t("tagline")}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight tracking-tight text-white">
              {t("appName")}: {t("yourTurnLineByLine")}
            </h1>

            <p className="text-sm sm:text-base text-[#D2DFCC] leading-relaxed max-w-2xl">
              {t("step1Desc")}
            </p>

            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 rounded-xl bg-[#426B50] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md hover:bg-[#426B50]/90 transition-all"
              >
                <Store className="size-4" />
                <span>{t("browseMarket")}</span>
              </Link>

              <Link
                to={user ? "/farmer" : "/auth"}
                className="inline-flex items-center gap-2 rounded-xl border border-[#A9BDA4]/60 bg-[#2A4E39]/70 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#2A4E39] transition-all"
              >
                <Calendar className="size-4 text-[#B7C9AE]" />
                <span>{user ? t("farmerHub") : t("signIn")}</span>
              </Link>

              <Link
                to="/queue"
                className="inline-flex items-center gap-2 rounded-xl border border-[#A9BDA4]/40 bg-black/20 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#D2DFCC] hover:bg-black/30 transition-all"
              >
                <span>{t("govProcurement")}</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </section>

        {/* ==============================================================
            SECTION 2: MAIN PLATFORM SERVICES (3 COMPACT CARDS)
            ============================================================== */}
        <section className="space-y-4">
          <div className="grid gap-5 md:grid-cols-3">
            {/* Card 1: Farmer Produce */}
            <div className="rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-5 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="size-10 rounded-xl bg-[#426B50] text-white flex items-center justify-center shadow-xs">
                  <Leaf className="size-5" />
                </div>
                <h3 className="text-base font-bold text-[#203E2C]">{t("producerSectionTitle")}</h3>
                <p className="text-xs text-[#4D6453] leading-relaxed">{t("producerSectionDesc")}</p>
              </div>
              <div className="pt-4 border-t border-[#A9BDA4]/50 mt-4">
                <Link
                  to={user ? "/my-listings" : "/auth"}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#426B50] hover:text-[#203E2C] transition-colors"
                >
                  <span>{t("myCropListings")}</span>
                  <ArrowRight className="size-3" />
                </Link>
              </div>
            </div>

            {/* Card 2: Individual Buyer */}
            <div className="rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-5 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="size-10 rounded-xl bg-[#426B50] text-white flex items-center justify-center shadow-xs">
                  <Store className="size-5" />
                </div>
                <h3 className="text-base font-bold text-[#203E2C]">{t("buyerSectionTitle")}</h3>
                <p className="text-xs text-[#4D6453] leading-relaxed">{t("buyerSectionDesc")}</p>
              </div>
              <div className="pt-4 border-t border-[#A9BDA4]/50 mt-4">
                <Link
                  to="/marketplace"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#426B50] hover:text-[#203E2C] transition-colors"
                >
                  <span>{t("browseMarket")}</span>
                  <ArrowRight className="size-3" />
                </Link>
              </div>
            </div>

            {/* Card 3: Government MSP Procurement */}
            <div className="rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-5 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-3">
                <div className="size-10 rounded-xl bg-[#426B50] text-white flex items-center justify-center shadow-xs">
                  <Calendar className="size-5" />
                </div>
                <h3 className="text-base font-bold text-[#203E2C]">{t("govProcurement")}</h3>
                <p className="text-xs text-[#4D6453] leading-relaxed">{t("step1Desc")}</p>
              </div>
              <div className="pt-4 border-t border-[#A9BDA4]/50 mt-4">
                <Link
                  to="/queue"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#426B50] hover:text-[#203E2C] transition-colors"
                >
                  <span>{t("viewAllCentres")}</span>
                  <ArrowRight className="size-3" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ==============================================================
            SECTION 3: LIVE PROCUREMENT QUEUE MONITOR (COMPACT TABLE)
            Fixed text overlap: strict column widths, clean typography
            ============================================================== */}
        <section className="rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-5 sm:p-6 shadow-sm space-y-4">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#A9BDA4]/60 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-[#2D6A4F] animate-pulse" />
                <h2 className="text-base sm:text-lg font-bold text-[#203E2C]">
                  {t("liveMandiCounter")}
                </h2>
              </div>
              <p className="text-xs text-[#4D6453] mt-0.5">{t("realtimeUpdates")}</p>
            </div>

            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#B7C9AE] border border-[#A9BDA4] px-2 py-0.5 text-[11px] font-mono font-medium text-[#203E2C]">
                {t("cycleReset")}: #{primaryCentre?.active_cycle_number || 1}
              </span>
              <button
                onClick={() => setIsCollapsed(!isCollapsed)}
                className="p-1 rounded-md text-[#4D6453] hover:text-[#203E2C] hover:bg-[#B7C9AE]/50 transition-colors"
                title={isCollapsed ? t("expandQueue") : t("minimizeQueue")}
                aria-label={isCollapsed ? t("expandQueue") : t("minimizeQueue")}
              >
                {isCollapsed ? (
                  <ChevronDown className="size-4" />
                ) : (
                  <ChevronUp className="size-4" />
                )}
              </button>
            </div>
          </div>

          {!isCollapsed && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#A9BDA4]/60 text-[11px] font-semibold text-[#4D6453]">
                    <th className="py-2.5 px-3 min-w-[140px]">{t("centre")}</th>
                    <th className="py-2.5 px-3 min-w-[100px]">{t("district")}</th>
                    <th className="py-2.5 px-3 min-w-[80px] text-center">{t("waiting")}</th>
                    <th className="py-2.5 px-3 min-w-[90px] text-center">{t("serving")}</th>
                    <th className="py-2.5 px-3 min-w-[80px] text-right">{t("status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#A9BDA4]/40">
                  {queueQuery.isLoading ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-6 text-center text-xs text-[#4D6453] animate-pulse"
                      >
                        Loading live queue status...
                      </td>
                    </tr>
                  ) : queueData.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-xs text-[#4D6453]">
                        No active queue centres available.
                      </td>
                    </tr>
                  ) : (
                    queueData.slice(0, 5).map((centre) => (
                      <tr
                        key={centre.centre_id}
                        className="hover:bg-[#B7C9AE]/30 transition-colors"
                      >
                        <td className="py-3 px-3 font-medium text-[#203E2C] truncate max-w-[200px]">
                          {centre.centre_name}
                        </td>
                        <td className="py-3 px-3 text-[#4D6453] truncate max-w-[120px]">
                          {centre.location}
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-medium text-[#203E2C]">
                          {centre.pending_farmers ?? 0}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className="font-mono font-bold text-sm text-[#426B50]">
                            {centre.serving_token ? formatToken(centre.serving_token) : "—"}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                              centre.is_serving
                                ? "bg-[#2D6A4F]/15 text-[#2D6A4F] border border-[#2D6A4F]/30"
                                : "bg-[#B7C9AE]/60 text-[#4D6453]"
                            }`}
                          >
                            {centre.is_serving ? t("active") : t("inactive")}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer Bar of Queue Desk */}
          <div className="pt-3 border-t border-[#A9BDA4]/60 flex flex-wrap items-center justify-between text-xs text-[#4D6453] gap-2">
            <span className="flex items-center gap-1 font-mono text-[11px]">
              <Clock className="size-3 text-[#426B50]" /> {t("nextReset")}: {nextReset}
            </span>
            <Link
              to="/queue"
              className="text-[#426B50] font-semibold hover:underline inline-flex items-center gap-1"
            >
              <span>{t("viewAllCentres")}</span>
              <ArrowRight className="size-3" />
            </Link>
          </div>
        </section>

        {/* ==============================================================
            SECTION 4: MARKETPLACE PREVIEW (ACTUAL LISTINGS)
            ============================================================== */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#203E2C]">{t("marketplace")}</h2>
              <p className="text-xs text-[#4D6453]">{t("availableForSale")}</p>
            </div>
            <Link
              to="/marketplace"
              className="text-xs font-semibold text-[#426B50] hover:underline inline-flex items-center gap-1"
            >
              <span>{t("browseMarket")}</span>
              <ArrowRight className="size-3" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {previewListings.length === 0 ? (
              <div className="col-span-full py-8 text-center text-xs text-[#4D6453] bg-[#E3EBDD] rounded-2xl border border-[#A9BDA4]">
                {t("noListingsFound")}
              </div>
            ) : (
              previewListings.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-4 flex flex-col justify-between hover:shadow-md transition-shadow space-y-3"
                >
                  <div className="space-y-2">
                    {/* Representative Crop Image */}
                    <div className="h-32 w-full rounded-xl bg-[#D2DFCC] overflow-hidden border border-[#A9BDA4]/50 flex items-center justify-center">
                      <img
                        src={
                          item.category?.toLowerCase().includes("rice") ||
                          item.crop_name?.toLowerCase().includes("rice") ||
                          item.crop_name?.toLowerCase().includes("paddy")
                            ? "/images/crops/paddy-rice.svg"
                            : item.category?.toLowerCase().includes("pulse") ||
                                item.category?.toLowerCase().includes("gram") ||
                                item.crop_name?.toLowerCase().includes("chana")
                              ? "/images/crops/pulses-chana.svg"
                              : item.category?.toLowerCase().includes("oil") ||
                                  item.crop_name?.toLowerCase().includes("mustard")
                                ? "/images/crops/oilseeds-mustard.svg"
                                : item.category?.toLowerCase().includes("veg")
                                  ? "/images/crops/vegetables-fresh.svg"
                                  : "/images/crops/wheat-harvest.svg"
                        }
                        alt={item.crop_name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </div>

                    <div className="flex items-start justify-between gap-1">
                      <h4 className="font-bold text-sm text-[#203E2C] truncate">
                        {item.crop_name}
                      </h4>
                      <span className="shrink-0 rounded bg-[#B7C9AE] px-1.5 py-0.5 text-[9px] font-semibold text-[#203E2C]">
                        {item.quality_grade || "Grade A"}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#4D6453]">
                      📍 {item.location_district || item.location_pincode || "Punjab"}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#A9BDA4]/50 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[10px] text-[#4D6453] block">{t("askingPrice")}</span>
                      <span className="font-bold text-sm text-[#426B50]">
                        ₹{item.asking_price}/{item.unit || "quintal"}
                      </span>
                    </div>
                    <Link
                      to="/marketplace"
                      className="px-2.5 py-1 rounded-lg bg-[#426B50] text-white text-[11px] font-semibold hover:bg-[#426B50]/90 transition-colors"
                    >
                      {t("viewDetails")}
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* ==============================================================
            SECTION 5: HOW AGRONEX WORKS (3 CONCISE STEPS)
            ============================================================== */}
        <section className="rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-6 sm:p-8 space-y-6">
          <div className="text-center max-w-xl mx-auto space-y-1">
            <h2 className="text-lg sm:text-xl font-bold text-[#203E2C]">{t("howAgronexWorks")}</h2>
            <p className="text-xs text-[#4D6453]">{t("step1Desc")}</p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {/* Step 1 */}
            <div className="text-center space-y-2 p-4 rounded-xl bg-[#D2DFCC]/60 border border-[#A9BDA4]/50">
              <div className="size-9 rounded-full bg-[#426B50] text-white flex items-center justify-center font-bold text-xs mx-auto">
                1
              </div>
              <h3 className="font-bold text-sm text-[#203E2C]">{t("step1Title")}</h3>
              <p className="text-xs text-[#4D6453] leading-relaxed">{t("step1Desc")}</p>
            </div>

            {/* Step 2 */}
            <div className="text-center space-y-2 p-4 rounded-xl bg-[#D2DFCC]/60 border border-[#A9BDA4]/50">
              <div className="size-9 rounded-full bg-[#426B50] text-white flex items-center justify-center font-bold text-xs mx-auto">
                2
              </div>
              <h3 className="font-bold text-sm text-[#203E2C]">{t("step2Title")}</h3>
              <p className="text-xs text-[#4D6453] leading-relaxed">{t("step2Desc")}</p>
            </div>

            {/* Step 3 */}
            <div className="text-center space-y-2 p-4 rounded-xl bg-[#D2DFCC]/60 border border-[#A9BDA4]/50">
              <div className="size-9 rounded-full bg-[#426B50] text-white flex items-center justify-center font-bold text-xs mx-auto">
                3
              </div>
              <h3 className="font-bold text-sm text-[#203E2C]">{t("step3Title")}</h3>
              <p className="text-xs text-[#4D6453] leading-relaxed">{t("step3Desc")}</p>
            </div>
          </div>
        </section>

        {/* ==============================================================
            SECTION 6: CLEAN BOTANICAL FOOTER
            ============================================================== */}
        <footer className="border-t border-[#A9BDA4] pt-8 pb-4 text-xs text-[#4D6453] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-[#203E2C]">AGRONEX</span>
            <span>•</span>
            <span>{t("tagline")}</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/marketplace" className="hover:text-[#203E2C] transition-colors">
              {t("marketplace")}
            </Link>
            <Link to="/queue" className="hover:text-[#203E2C] transition-colors">
              {t("govProcurement")}
            </Link>
            <Link to="/enterprise" className="hover:text-[#203E2C] transition-colors">
              {t("enterprise")}
            </Link>
          </div>
        </footer>
      </div>
    </AppShell>
  );
}
