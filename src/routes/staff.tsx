import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { useRole, useSession } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";

import {
  STATUS_FLOW,
  STATUS_LABEL,
  fetchBookings,
  fetchSlots,
  fetchCentres,
  formatToken,
  type Booking,
  type BookingStatus,
} from "@/lib/queue";

export const Route = createFileRoute("/staff")({
  head: () => ({
    meta: [
      { title: "Staff Queue Desk — AGRONEX" },
      {
        name: "description",
        content:
          "Centre staff dashboard: call the next token and move each farmer from arrival to payment.",
      },
    ],
  }),
  component: StaffPage,
});

function StaffPage() {
  const { user, loading } = useSession();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const role = useRole(user);
  const [centreId, setCentreId] = useState("");
  const [selectedSlotId, setSelectedSlotId] = useState("");

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth" });
  }, [loading, user, navigate]);

  const centres = useQuery({ queryKey: ["centres"], queryFn: fetchCentres, refetchInterval: 5000 });

  useEffect(() => {
    if (!centreId && centres.data?.length) setCentreId(centres.data[0]!.id);
  }, [centres.data, centreId]);

  const bookings = useQuery({
    queryKey: ["bookings", centreId],
    queryFn: () => fetchBookings(centreId),
    enabled: !!centreId,
  });
  const slots = useQuery({
    queryKey: ["slots", centreId],
    queryFn: () => fetchSlots(centreId, new Date().toISOString().split("T")[0] || ""),
    enabled: !!centreId,
  });

  const centre = centres.data?.find((c) => c.id === centreId);
  const waiting = (bookings.data ?? []).filter(
    (b) => b.status === "booked" || b.status === "waiting",
  );
  const inProgress = (bookings.data ?? []).filter((b) => b.status === "serving");
  const done = (bookings.data ?? []).filter((b) => b.status === "completed");

  const serveNext = useMutation({
    mutationFn: async () => {
      const next = waiting[0];

      if (!next || !centre) {
        throw new Error("No one is waiting");
      }

      const token = typeof window !== "undefined" ? localStorage.getItem("agronex_token") : null;
      const authHeader = token ? { Authorization: `Bearer ${token}` } : {};

      const tokenNumber = Number(String(next.token_number).replace("A-", ""));

      const centreResponse = await fetch(
        `http://localhost:5000/api/centres/${centre.id}/current-token`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...authHeader,
          },
          body: JSON.stringify({
            current_token: tokenNumber,
          }),
        },
      );

      const centreData = await centreResponse.json();

      if (!centreResponse.ok) {
        throw new Error(centreData.error || "Failed to update current token");
      }

      const bookingResponse = await fetch(`http://localhost:5000/api/bookings/${next.id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...authHeader,
        },
        body: JSON.stringify({
          status: "serving",
        }),
      });

      const bookingData = await bookingResponse.json();

      if (!bookingResponse.ok) {
        throw new Error(bookingData.error || "Failed to update booking");
      }

      return next;
    },

    onSuccess: (next) => {
      toast.success(`${t("servingToken")}: ${formatToken(next.token_number)}`);

      queryClient.invalidateQueries({
        queryKey: ["bookings"],
      });

      queryClient.invalidateQueries({
        queryKey: ["centres"],
      });
    },

    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not call next token");
    },
  });

  const advance = useMutation({
    mutationFn: async (booking: Booking) => {
      const idx = STATUS_FLOW.indexOf(booking.status);

      const next = STATUS_FLOW[Math.min(idx + 1, STATUS_FLOW.length - 1)] as BookingStatus;
      const token = typeof window !== "undefined" ? localStorage.getItem("agronex_token") : null;
      const authHeader = token ? { Authorization: `Bearer ${token}` } : {};

      const response = await fetch(`http://localhost:5000/api/bookings/${booking.id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...authHeader,
        },
        body: JSON.stringify({
          status: next,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to update booking");
      }

      return next;
    },

    onSuccess: (next) => {
      toast.success(STATUS_LABEL[next]);

      queryClient.invalidateQueries({
        queryKey: ["bookings"],
      });
    },

    onError: (e) => toast.error(e instanceof Error ? e.message : "Update failed"),
  });

  if (!user) return null;

  if (role.data && role.data !== "staff" && role.data !== "admin") {
    return (
      <AppShell>
        <div className="mx-auto mt-16 max-w-md rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-8 text-center text-[#203E2C]">
          <h1 className="text-xl font-bold">{t("staffDesk")}</h1>
          <p className="mt-2 text-xs text-[#4D6453]">
            This account is registered as a farmer or buyer. Only authorized staff and
            administrators can operate the procurement counter.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <section className="space-y-6">
        {/* Header Card */}
        <div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-block rounded-full bg-[#426B50]/10 border border-[#426B50]/20 px-3 py-0.5 text-[11px] font-semibold text-[#426B50] uppercase tracking-wider">
              {t("staff")}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#203E2C] tracking-tight">
              {t("staffDesk")}
            </h1>
            <p className="text-xs sm:text-sm text-[#4D6453]">{t("liveMandiCounter")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={centreId}
              onChange={(e) => setCentreId(e.target.value)}
              className="rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] px-3.5 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
            >
              {centres.data?.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#E3EBDD]">
                  {c.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => serveNext.mutate()}
              disabled={serveNext.isPending || waiting.length === 0}
              className="rounded-xl bg-[#426B50] px-4 py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm disabled:opacity-50 transition-all"
            >
              {t("servingToken")}
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat label={t("serving")} value={centre ? formatToken(centre.current_token) : "—"} />
          <Stat label={t("waiting")} value={String(waiting.length)} />
          <Stat label={t("inQueue")} value={String(inProgress.length)} />
          <Stat label={t("completed")} value={String(done.length)} />
        </div>

        {/* Two Columns: Waiting & In-progress */}
        <div className="grid gap-5 md:grid-cols-2">
          {/* Waiting Column */}
          <div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#426B50]">
              {t("waiting")} ({waiting.length})
            </p>
            <ul className="space-y-2">
              {waiting.length === 0 && (
                <li className="text-xs text-[#4D6453] py-4 text-center">Nobody waiting.</li>
              )}
              {waiting.map((b, i) => (
                <li
                  key={b.id}
                  className="flex items-center justify-between rounded-xl bg-[#D2DFCC]/40 border border-[#A9BDA4]/40 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-mono text-xs font-bold text-[#203E2C]">
                      {formatToken(b.token_number)}
                    </p>
                    <p className="text-[11px] text-[#4D6453]">
                      {b.crop} · {b.quantity_kg} kg · {STATUS_LABEL[b.status]}
                    </p>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#426B50] font-semibold">
                    {i === 0 ? "Next" : `#${i + 1}`}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* At the Counter Column */}
          <div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#426B50]">
              {t("nowServingCounter")} ({inProgress.length})
            </p>
            <ul className="space-y-2">
              {inProgress.length === 0 && (
                <li className="text-xs text-[#4D6453] py-4 text-center">Counter is idle.</li>
              )}
              {inProgress.map((b) => (
                <li
                  key={b.id}
                  className="flex items-center justify-between rounded-xl bg-[#D2DFCC]/40 border border-[#A9BDA4]/40 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-mono text-xs font-bold text-[#203E2C]">
                      {formatToken(b.token_number)}
                    </p>
                    <p className="text-[11px] text-[#4D6453]">
                      {b.crop} · {STATUS_LABEL[b.status]}
                    </p>
                  </div>
                  <button
                    onClick={() => advance.mutate(b)}
                    className="rounded-xl bg-[#426B50] px-3.5 py-1.5 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm"
                  >
                    {t("completed")}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-3.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#4D6453]">{label}</p>
      <p className="mt-1 text-2xl font-black text-[#203E2C]">{value}</p>
    </div>
  );
}
