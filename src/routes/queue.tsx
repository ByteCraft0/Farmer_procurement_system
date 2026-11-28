import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Calendar, Search, Filter, ArrowRight, Building2, RefreshCw, MapPin } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSession } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { fetchQueueOverview, type QueueOverviewCentre } from "@/lib/queue";

export const Route = createFileRoute("/queue")({
  head: () => ({
    meta: [
      { title: "Live Procurement Queue & 3-Day Token Desk — AGRONEX" },
      {
        name: "description",
        content:
          "Monitor real-time serving tokens, 3-day cycle status, and queue positions across all government MSP procurement centres.",
      },
    ],
  }),
  component: QueueMonitoringPage,
});

function QueueMonitoringPage() {
  const { user } = useSession();
  const { t } = useLanguage();
  const [search, setSearch] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("all");

  const {
    data: overview = [],
    isLoading,
    isRefetching,
    refetch,
  } = useQuery<QueueOverviewCentre[]>({
    queryKey: ["queue_cycle_overview"],
    queryFn: () => fetchQueueOverview(),
    refetchInterval: 4000,
  });

  // Unique locations for filtering
  const locations = ["all", ...Array.from(new Set(overview.map((c) => c.location)))];

  const filtered = overview.filter((c) => {
    const matchesSearch =
      c.centre_name.toLowerCase().includes(search.toLowerCase()) ||
      c.location.toLowerCase().includes(search.toLowerCase());
    const matchesLocation = selectedLocation === "all" || c.location === selectedLocation;
    return matchesSearch && matchesLocation;
  });

  const nextReset = overview[0]?.next_cycle_reset
    ? new Date(overview[0].next_cycle_reset).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Midnight (Asia/Kolkata)";

  const activeCycleNum = overview[0]?.active_cycle_number || 1;
  const totalPending = overview.reduce((acc, c) => acc + (c.pending_farmers || 0), 0);
  const activelyServingCount = overview.filter((c) => c.is_serving).length;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header Banner */}
        <section className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-[#426B50]/10 border border-[#426B50]/20 px-3 py-0.5 text-[11px] text-[#426B50] font-semibold">
                <Calendar className="size-3.5" />
                <span>
                  {t("cycleInfo")}: #{activeCycleNum}
                </span>
              </div>
              <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#203E2C] tracking-tight">
                {t("liveMandiCounter")}
              </h1>
              <p className="text-xs sm:text-sm text-[#4D6453] mt-1 max-w-2xl">{t("cycleReset")}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => refetch()}
                disabled={isRefetching}
                className="flex items-center gap-1.5 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 px-3.5 py-2 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC] transition-colors"
                title={t("realtimeUpdates")}
              >
                <RefreshCw className={`size-3.5 ${isRefetching ? "animate-spin" : ""}`} />
                <span>{t("realtimeUpdates")}</span>
              </button>

              <Link
                to={user ? "/farmer" : "/auth"}
                className="flex items-center gap-1.5 rounded-xl bg-[#426B50] px-4 py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm transition-all"
              >
                <span>{t("bookSlotLiveQueue")}</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-[#A9BDA4]/40">
            <div className="rounded-xl bg-[#D2DFCC]/40 border border-[#A9BDA4]/40 p-3">
              <span className="block font-mono text-[10px] text-[#4D6453] uppercase">
                {t("cycleInfo")}
              </span>
              <span className="text-xl font-bold text-[#203E2C]">#{activeCycleNum}</span>
            </div>

            <div className="rounded-xl bg-[#D2DFCC]/40 border border-[#A9BDA4]/40 p-3">
              <span className="block font-mono text-[10px] text-[#4D6453] uppercase">
                {t("serving")}
              </span>
              <span className="text-xl font-bold text-[#426B50]">
                {activelyServingCount} {t("centre")}
              </span>
            </div>

            <div className="rounded-xl bg-[#D2DFCC]/40 border border-[#A9BDA4]/40 p-3">
              <span className="block font-mono text-[10px] text-[#4D6453] uppercase">
                {t("waiting")}
              </span>
              <span className="text-xl font-bold text-[#203E2C]">{totalPending}</span>
            </div>

            <div className="rounded-xl bg-[#D2DFCC]/40 border border-[#A9BDA4]/40 p-3">
              <span className="block font-mono text-[10px] text-[#4D6453] uppercase">
                {t("nextReset")}
              </span>
              <span className="font-mono text-xs font-semibold text-[#203E2C] truncate block mt-1">
                {nextReset}
              </span>
            </div>
          </div>
        </section>

        {/* Search & Location Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-2.5 size-4 text-[#4D6453]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`${t("centre")}, ${t("district")}...`}
              className="w-full rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] pl-10 pr-4 py-2 text-xs text-[#203E2C] placeholder:text-[#4D6453]/60 focus:border-[#426B50] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="size-3.5 text-[#4D6453]" />
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className="rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] px-3 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
            >
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc === "all" ? t("allDistricts") : loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Queue Cards Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((sk) => (
              <div
                key={sk}
                className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-5 space-y-3"
              >
                <div className="h-5 w-3/4 rounded bg-[#D2DFCC]/70 animate-pulse" />
                <div className="h-4 w-1/2 rounded bg-[#D2DFCC]/70 animate-pulse" />
                <div className="h-12 w-full rounded-xl bg-[#D2DFCC]/50 animate-pulse" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-10 text-center space-y-2">
            <Building2 className="size-8 text-[#4D6453] mx-auto" />
            <h3 className="font-semibold text-[#203E2C] text-sm">{t("noListingsFound")}</h3>
            <p className="text-xs text-[#4D6453]">{t("clearFilters")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((centre) => (
              <div
                key={centre.centre_id}
                className="flex flex-col justify-between rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/95 p-5 shadow-sm hover:shadow-md hover:border-[#426B50]/40 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-base text-[#203E2C]">{centre.centre_name}</h3>
                      <p className="flex items-center gap-1 text-xs text-[#4D6453] mt-0.5">
                        <MapPin className="size-3 text-[#426B50]" />
                        <span>{centre.location}</span>
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-mono font-semibold uppercase ${
                        centre.is_serving
                          ? "bg-[#426B50]/15 text-[#426B50] border border-[#426B50]/30"
                          : "bg-[#D2DFCC]/60 text-[#4D6453]"
                      }`}
                    >
                      {centre.is_serving ? `● ${t("serving")}` : t("notServing")}
                    </span>
                  </div>

                  {/* Serving Token Display Box */}
                  <div className="mt-3.5 rounded-xl bg-[#D2DFCC]/40 border border-[#A9BDA4]/40 p-3 text-center">
                    <span className="block font-mono text-[9px] uppercase tracking-wider text-[#4D6453]">
                      {t("nowServingCounter")}
                    </span>
                    <span
                      className={`text-2xl font-black tracking-tight ${
                        centre.is_serving ? "text-[#426B50]" : "text-[#4D6453]"
                      }`}
                    >
                      {centre.serving_token}
                    </span>
                  </div>

                  {/* Centre Queue Details */}
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-[#E3EBDD] border border-[#A9BDA4]/40 p-2">
                      <span className="block font-mono text-[9px] text-[#4D6453] uppercase">
                        {t("waiting")}
                      </span>
                      <span className="font-semibold text-[#203E2C]">
                        {centre.pending_farmers} {t("farmer")}
                      </span>
                    </div>

                    <div className="rounded-lg bg-[#E3EBDD] border border-[#A9BDA4]/40 p-2">
                      <span className="block font-mono text-[9px] text-[#4D6453] uppercase">
                        {t("status")}
                      </span>
                      <span className="font-semibold text-[#203E2C]">{centre.capacity} slots</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#A9BDA4]/30 flex items-center justify-between text-xs">
                  <span className="font-mono text-[10px] text-[#4D6453]">
                    {t("nextReset")}:{" "}
                    {new Date(centre.next_cycle_reset).toLocaleDateString("en-IN")}
                  </span>

                  <Link
                    to={user ? "/farmer" : "/auth"}
                    className="font-semibold text-[#426B50] hover:text-[#203E2C] flex items-center gap-1"
                  >
                    <span>{t("bookSlotLiveQueue")}</span>
                    <ArrowRight className="size-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
