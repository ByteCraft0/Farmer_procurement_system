import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Calendar,
  Store,
  FileText,
  Shield,
  MessageCircle,
  Truck,
  Sparkles,
  ArrowRight,
  Clock,
  UserCheck,
  Plus,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { useProfile, useSession } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { triggerCelebrationBurst } from "@/lib/motion";
import {
  fetchMyListings,
  fetchRequests,
  fetchOrders,
  type PurchaseRequest,
  type Order,
} from "@/lib/marketplaceApi";

import {
  STATUS_FLOW,
  STATUS_LABEL,
  fetchBookings,
  fetchCentres,
  fetchSlots,
  formatTime,
  formatToken,
  peopleAhead,
  today,
  waitMinutes,
  createBooking,
  markArrived,
  cancelBooking,
  type Booking,
} from "@/lib/queue";

export const Route = createFileRoute("/farmer")({
  head: () => ({
    meta: [
      {
        title: "My Token & Live Queue — AGRONEX",
      },
      {
        name: "description",
        content: "Book a procurement slot, get your token and watch the live queue.",
      },
    ],
  }),
  component: FarmerPage,
});

const CROPS = ["Wheat", "Paddy", "Rice", "Gram", "Sorghum", "Others"];

type Notification = {
  id: number;
  user_id: number;
  booking_id: number | null;
  type: "sms" | "app";
  title: string | null;
  message: string;
  status: "pending" | "sent" | "failed";
  sent_at: string | null;
  created_at: string;
};

function FarmerPage() {
  const { user, loading } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profile = useProfile(user);
  const { t } = useLanguage();

  const myListingsQuery = useQuery({
    queryKey: ["my-listings"],
    queryFn: () => fetchMyListings(),
    enabled: !!user,
  });

  const myRequestsQuery = useQuery({
    queryKey: ["my-requests"],
    queryFn: () => fetchRequests(),
    enabled: !!user,
  });

  const myOrdersQuery = useQuery({
    queryKey: ["my-orders"],
    queryFn: () => fetchOrders(),
    enabled: !!user,
  });

  const [centreId, setCentreId] = useState("");
  const [selectedDate, setSelectedDate] = useState(today());
  const [slotId, setSlotId] = useState("");
  const [crop, setCrop] = useState(CROPS[0]);
  const [quantity, setQuantity] = useState("500");
  const [notificationsExpanded, setNotificationsExpanded] = useState(true);

  // --------------------------------------------------
  // REDIRECT IF NOT LOGGED IN
  // --------------------------------------------------

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/auth" });
    }
  }, [loading, user, navigate]);

  // --------------------------------------------------
  // FETCH CENTRES
  // --------------------------------------------------

  const centres = useQuery({
    queryKey: ["centres"],
    queryFn: fetchCentres,
    refetchInterval: 5000,
  });

  // Automatically select first centre
  useEffect(() => {
    if (!centreId && centres.data?.length && centres.data[0]) {
      setCentreId(String(centres.data[0].id));
    }
  }, [centres.data, centreId]);

  // --------------------------------------------------
  // FETCH SLOTS
  // --------------------------------------------------

  const slots = useQuery({
    queryKey: ["slots", centreId, selectedDate],
    enabled: !!centreId && !!selectedDate,
    queryFn: () => fetchSlots(centreId, selectedDate),
    refetchInterval: 5000,
  });

  // --------------------------------------------------
  // FETCH BOOKINGS
  // --------------------------------------------------

  const bookings = useQuery({
    queryKey: ["bookings", centreId],
    enabled: !!centreId,
    queryFn: () => fetchBookings(centreId),
    refetchInterval: 4000,
  });

  // --------------------------------------------------
  // FETCH NOTIFICATIONS
  // --------------------------------------------------

  const notifications = useQuery<Notification[]>({
    queryKey: ["notifications", user?.id],
    enabled: !!user?.id,

    queryFn: async () => {
      if (!user?.id) {
        return [];
      }

      const token = typeof window !== "undefined" ? localStorage.getItem("agronex_token") : null;
      const response = await fetch(`http://localhost:5000/api/notifications/${user.id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!response.ok) {
        throw new Error("Failed to fetch notifications");
      }

      return response.json();
    },

    refetchInterval: 5000,
  });

  // --------------------------------------------------
  // CURRENT CENTRE
  // --------------------------------------------------

  const centre = centres.data?.find((c) => String(c.id) === String(centreId));

  // --------------------------------------------------
  // FARMER'S ACTIVE BOOKING
  // --------------------------------------------------

  const myBooking = useMemo(() => {
    if (!bookings.data || !user?.id) {
      return null;
    }

    return (
      bookings.data.find(
        (booking) =>
          String(booking.farmer_id) === String(user.id) &&
          booking.status !== "completed" &&
          booking.status !== "cancelled",
      ) ?? null
    );
  }, [bookings.data, user?.id]);

  // --------------------------------------------------
  // WAITING TOKENS
  // --------------------------------------------------

  const waitingTokens = (bookings.data ?? [])
    .filter((booking) => booking.status === "booked" || booking.status === "waiting")
    .map((booking) => booking.token_number);

  // --------------------------------------------------
  // PEOPLE AHEAD
  // --------------------------------------------------

  const ahead =
    myBooking && centre
      ? peopleAhead(myBooking.token_number, centre.current_token, waitingTokens)
      : 0;

  const wait = centre ? waitMinutes(ahead, centre.avg_minutes) : 0;

  // --------------------------------------------------
  // SLOT COUNTS
  // --------------------------------------------------

  const slotCounts = useMemo(() => {
    const counts: Record<string, number> = {};

    for (const booking of bookings.data ?? []) {
      counts[String(booking.slot_id)] = (counts[String(booking.slot_id)] ?? 0) + 1;
    }

    return counts;
  }, [bookings.data]);

  // --------------------------------------------------
  // CREATE BOOKING
  // --------------------------------------------------

  const book = useMutation({
    mutationFn: async () => {
      if (!selectedDate) {
        throw new Error("Please select a date");
      }

      if (!slotId) {
        throw new Error("Please select a time slot");
      }

      if (!user?.id) {
        throw new Error("You must be logged in");
      }

      if (!quantity || Number(quantity) <= 0) {
        throw new Error("Please enter a valid quantity");
      }

      /*
       * Keep this call compatible with your current createBooking()
       * function.
       *
       * If createBooking() supports date/crop/quantity, update the
       * function in @/lib/queue accordingly.
       */
      return createBooking(String(user.id), String(slotId));
    },

    onSuccess: (booking) => {
      toast.success(`Booking successful! Your token is ${formatToken(booking.token_number)}`);
      triggerCelebrationBurst();

      setSlotId("");

      queryClient.invalidateQueries({
        queryKey: ["bookings"],
      });

      queryClient.invalidateQueries({
        queryKey: ["slots"],
      });

      queryClient.invalidateQueries({
        queryKey: ["centres"],
      });

      queryClient.invalidateQueries({
        queryKey: ["notifications", user?.id],
      });
    },

    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Booking failed");
    },
  });

  // --------------------------------------------------
  // MARK ARRIVED
  // --------------------------------------------------

  const arrive = useMutation({
    mutationFn: async (booking: Booking) => {
      return markArrived(String(booking.id));
    },

    onSuccess: () => {
      toast.success("You have been marked as arrived");

      queryClient.invalidateQueries({
        queryKey: ["bookings"],
      });

      queryClient.invalidateQueries({
        queryKey: ["notifications", user?.id],
      });
    },

    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not mark arrival");
    },
  });

  // --------------------------------------------------
  // CANCEL BOOKING
  // --------------------------------------------------

  const cancel = useMutation({
    mutationFn: async (booking: Booking) => {
      return cancelBooking(String(booking.id));
    },

    onSuccess: () => {
      toast.success("Booking cancelled and slot released");

      queryClient.invalidateQueries({
        queryKey: ["bookings"],
      });

      queryClient.invalidateQueries({
        queryKey: ["slots"],
      });

      queryClient.invalidateQueries({
        queryKey: ["centres"],
      });

      queryClient.invalidateQueries({
        queryKey: ["notifications", user?.id],
      });
    },

    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Could not cancel booking");
    },
  });

  // --------------------------------------------------
  // MARK NOTIFICATION AS READ
  // --------------------------------------------------

  const markNotificationRead = useMutation({
    mutationFn: async (notificationId: number) => {
      const token = typeof window !== "undefined" ? localStorage.getItem("agronex_token") : null;
      const response = await fetch(
        `http://localhost:5000/api/notifications/${notificationId}/read`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );

      if (!response.ok) {
        throw new Error("Failed to update notification");
      }

      return response.json();
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["notifications", user?.id],
      });
    },

    onError: () => {
      toast.error("Could not update notification");
    },
  });

  // --------------------------------------------------
  // QUEUE ROWS
  // --------------------------------------------------

  const queueRows = (bookings.data ?? []).filter(
    (booking) => booking.status !== "completed" && booking.status !== "cancelled",
  );

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // --------------------------------------------------
  // PAGE
  // --------------------------------------------------

  return (
    <AppShell>
      <div className="space-y-6">
        {/* =================================================
            FARMER MULTI-CHANNEL WORKSPACE RIBBON
        ================================================= */}
        <section>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Link
              to="/my-listings"
              className="btn-press flex items-center gap-3 rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-3.5 shadow-xs hover:border-[#426B50] transition-all"
            >
              <div className="grid size-9 place-items-center rounded-xl bg-[#426B50] text-white">
                <Store className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-xs text-[#203E2C] truncate">
                  {t("cropListingsTitle")}
                </p>
                <p className="text-[10px] text-[#4D6453] truncate">{t("manageCreate")}</p>
              </div>
            </Link>

            <Link
              to="/requests"
              className="btn-press flex items-center gap-3 rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-3.5 shadow-xs hover:border-[#426B50] transition-all"
            >
              <div className="grid size-9 place-items-center rounded-xl bg-[#426B50] text-white">
                <Shield className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-xs text-[#203E2C] truncate">{t("negotiations")}</p>
                <p className="text-[10px] text-[#4D6453] truncate">{t("offersAndRequests")}</p>
              </div>
            </Link>

            <Link
              to="/orders"
              className="btn-press flex items-center gap-3 rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-3.5 shadow-xs hover:border-[#426B50] transition-all"
            >
              <div className="grid size-9 place-items-center rounded-xl bg-[#426B50] text-white">
                <Truck className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-xs text-[#203E2C] truncate">{t("myOrders")}</p>
                <p className="text-[10px] text-[#4D6453] truncate">{t("trackDeliveries")}</p>
              </div>
            </Link>

            <Link
              to="/messages"
              className="btn-press flex items-center gap-3 rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-3.5 shadow-xs hover:border-[#426B50] transition-all"
            >
              <div className="grid size-9 place-items-center rounded-xl bg-[#426B50] text-white">
                <MessageCircle className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-xs text-[#203E2C] truncate">
                  {t("directMessages")}
                </p>
                <p className="text-[10px] text-[#4D6453] truncate">{t("multilingualChat")}</p>
              </div>
            </Link>
          </div>
        </section>

        {/* =================================================
            COMPACT WELCOME BANNER (Botanical Photography)
        ================================================= */}
        <section className="relative overflow-hidden rounded-2xl border border-[#A9BDA4] bg-[#203E2C] text-white shadow-md p-6 sm:p-8">
          <div className="absolute inset-0 z-0 opacity-35">
            <img
              src="/images/dashboard/farmer-field-banner.svg"
              alt="Farmer harvest field"
              className="h-full w-full object-cover"
              loading="lazy"
            />
          </div>
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-xl">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#89A383]/30 border border-[#89A383]/40 text-[10px] font-mono uppercase tracking-wider text-[#D2DFCC]">
                {t("farmerHub")}
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                {t("welcomeGreeting")},{" "}
                {profile.data?.full_name?.split(" ")[0] || user.name?.split(" ")[0] || "Farmer"}.
              </h1>
              <p className="text-xs text-[#B7C9AE] leading-relaxed">{t("step1Desc")}</p>
            </div>

            <div className="flex flex-wrap gap-2.5 shrink-0">
              <Link
                to="/my-listings"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#426B50] text-white text-xs font-semibold hover:bg-[#426B50]/90 transition-colors shadow-xs"
              >
                <Plus className="size-3.5" />
                <span>{t("createNewListing")}</span>
              </Link>
              <Link
                to="/queue"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#A9BDA4]/60 bg-black/20 text-[#D2DFCC] text-xs font-semibold hover:bg-black/30 transition-colors"
              >
                <Calendar className="size-3.5 text-[#B7C9AE]" />
                <span>{t("govProcurement")}</span>
              </Link>
            </div>
          </div>
        </section>

        {/* =================================================
            SUMMARY STATISTICS (4 ACTUAL DYNAMIC STATS)
        ================================================= */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] shadow-xs">
            <span className="text-[10px] font-mono uppercase text-[#4D6453] block truncate">
              {t("myCropListings")}
            </span>
            <span className="text-xl font-bold text-[#203E2C] mt-1 block font-mono">
              {myListingsQuery.data?.length ?? 0}
            </span>
          </div>

          <div className="p-4 rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] shadow-xs">
            <span className="text-[10px] font-mono uppercase text-[#4D6453] block truncate">
              {t("offersAndRequests")}
            </span>
            <span className="text-xl font-bold text-[#203E2C] mt-1 block font-mono">
              {myRequestsQuery.data?.filter((r: PurchaseRequest) => r.status === "pending")
                .length ?? 0}
            </span>
          </div>

          <div className="p-4 rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] shadow-xs">
            <span className="text-[10px] font-mono uppercase text-[#4D6453] block truncate">
              {t("myOrders")}
            </span>
            <span className="text-xl font-bold text-[#203E2C] mt-1 block font-mono">
              {myOrdersQuery.data?.filter(
                (o: Order) => o.order_status !== "delivered" && o.order_status !== "cancelled",
              ).length ?? 0}
            </span>
          </div>

          <div className="p-4 rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] shadow-xs">
            <span className="text-[10px] font-mono uppercase text-[#4D6453] block truncate">
              {t("yourToken")}
            </span>
            <span className="text-xl font-bold text-[#426B50] mt-1 block font-mono">
              {myBooking ? formatToken(myBooking.token_number) : "—"}
            </span>
          </div>
        </section>

        {/* =================================================
            GOVERNMENT PROCUREMENT QUEUE & TOKEN DESK
        ================================================= */}
        <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          {/* APPOINTMENT DETAILS & STATUS */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-6 shadow-xs space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#A9BDA4]/60 pb-3">
                <span className="text-xs font-semibold text-[#203E2C] flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#2D6A4F] animate-pulse" />
                  {t("liveMandiCounter")}
                </span>
                <span className="text-[10px] font-mono text-[#4D6453]">{centre?.name ?? ""}</span>
              </div>

              <div className="text-center py-4 bg-[#D2DFCC]/40 rounded-xl border border-[#A9BDA4]/40">
                <p className="text-[10px] uppercase font-mono text-[#4D6453]">
                  {t("nowServingCounter")}
                </p>
                <p className="text-4xl sm:text-5xl font-mono font-bold text-[#426B50] mt-1">
                  {centre ? formatToken(centre.current_token) : "—"}
                </p>
                <p className="text-xs text-[#4D6453] mt-2">
                  {myBooking ? `${ahead} ${t("farmersAhead")}` : t("bookSlotLiveQueue")}
                </p>
              </div>

              <div className="flex gap-2">
                <Stat
                  label={t("yourToken")}
                  value={myBooking ? formatToken(myBooking.token_number) : "—"}
                />
                <Stat label={t("estimatedWait")} value={myBooking ? `${wait}m` : "—"} />
                <Stat label={t("inQueue")} value={String(queueRows.length)} />
              </div>
            </div>

            {myBooking && (
              <div className="flex flex-wrap gap-2.5 pt-3 border-t border-[#A9BDA4]/60">
                {myBooking.status === "booked" && (
                  <>
                    <button
                      onClick={() => arrive.mutate(myBooking)}
                      disabled={arrive.isPending || cancel.isPending}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#426B50] text-white text-xs font-semibold hover:bg-[#426B50]/90 transition-colors disabled:opacity-50"
                    >
                      {arrive.isPending ? "Updating..." : t("arrivedAtCentre")}
                    </button>

                    <button
                      onClick={() => {
                        if (
                          window.confirm(
                            "Are you sure you want to cancel this booking and release the slot?",
                          )
                        ) {
                          cancel.mutate(myBooking);
                        }
                      }}
                      disabled={arrive.isPending || cancel.isPending}
                      className="py-2 px-3 rounded-xl border border-red-500/30 bg-red-500/10 text-xs font-semibold text-red-700 hover:bg-red-500/20 transition-colors disabled:opacity-50"
                    >
                      {cancel.isPending ? "Cancelling..." : t("cancelBooking")}
                    </button>
                  </>
                )}
                <span className="px-3 py-2 rounded-xl bg-[#B7C9AE] text-[#203E2C] text-xs font-semibold flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#2D6A4F]" />
                  {STATUS_LABEL[myBooking.status]}
                </span>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: BOOK A SLOT */}
          <div className="rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#A9BDA4]/60 pb-3">
              <h2 className="text-base sm:text-lg font-bold text-[#203E2C]">
                {t("govProcurement")}
              </h2>
              <span className="text-[10px] font-mono uppercase text-[#4D6453]">{selectedDate}</span>
            </div>

            {/* CENTRE SELECT */}
            <div>
              <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                {t("centre")}
              </label>
              <select
                value={centreId}
                onChange={(event) => {
                  setCentreId(event.target.value);
                  setSlotId("");
                }}
                className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3.5 py-2.5 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
              >
                {centres.data?.map((centre) => (
                  <option key={centre.id} value={centre.id}>
                    {centre.name} — {centre.location}
                  </option>
                ))}
              </select>
            </div>

            {/* DATE SELECT */}
            <div>
              <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                {t("pickCentreDateSlot")}
              </label>
              <input
                type="date"
                value={selectedDate}
                min={today()}
                onChange={(event) => {
                  setSelectedDate(event.target.value);
                  setSlotId("");
                }}
                className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3.5 py-2.5 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
              ></input>
            </div>

            {/* SLOTS */}
            <div>
              <label className="block text-[11px] font-semibold text-[#4D6453] mb-1.5">
                {t("inQueue")} / Time Slot
              </label>
              <div className="grid grid-cols-2 gap-2">
                {slots.isLoading && (
                  <p className="col-span-2 text-xs text-[#4D6453] animate-pulse">
                    Loading slots...
                  </p>
                )}
                {!slots.isLoading && slots.data?.length === 0 && (
                  <p className="col-span-2 text-xs text-[#4D6453]">
                    No slots available for this date.
                  </p>
                )}
                {slots.data?.map((slot) => {
                  const used = slot.booked ?? slotCounts[String(slot.id)] ?? 0;
                  const full = slot.status === "full" || used >= slot.capacity;
                  const active = String(slot.id) === String(slotId);

                  return (
                    <button
                      key={slot.id}
                      disabled={full}
                      onClick={() => setSlotId(String(slot.id))}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        active
                          ? "bg-[#426B50] text-white border-[#426B50] shadow-xs"
                          : "border-[#A9BDA4] bg-[#D2DFCC]/40 text-[#203E2C] hover:bg-[#B7C9AE]/40 disabled:opacity-40"
                      }`}
                    >
                      <p className="font-mono text-[11px] font-bold">
                        {formatTime(slot.start_time)} - {formatTime(slot.end_time)}
                      </p>
                      <p className="text-[10px] opacity-80 mt-0.5">
                        {full ? "Full" : `${Math.max(0, slot.capacity - used)} open`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CROP + QUANTITY */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                  {t("cropCategory")}
                </label>
                <select
                  value={crop}
                  onChange={(event) => setCrop(event.target.value)}
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                >
                  {CROPS.map((cropName) => (
                    <option key={cropName} value={cropName}>
                      {cropName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                  {t("quantity")} (kg)
                </label>
                <input
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  inputMode="numeric"
                  type="number"
                  min="1"
                  placeholder="500"
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                />
              </div>
            </div>

            {/* BOOK BUTTON */}
            <button
              onClick={() => book.mutate()}
              disabled={book.isPending || !selectedDate || !slotId}
              className="w-full py-2.5 rounded-xl bg-[#426B50] text-white text-xs font-semibold hover:bg-[#426B50]/90 transition-colors disabled:opacity-50 shadow-xs"
            >
              {book.isPending ? "Booking..." : t("confirm") || "Confirm Slot Booking"}
            </button>
          </div>
        </section>

        {/* =================================================
            NOTIFICATIONS (Bounded Height with Expand/Collapse)
        ================================================= */}
        <section className="rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#A9BDA4]/60 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#203E2C]">{t("notifications")}</h2>
                <span className="rounded-md bg-[#B7C9AE] border border-[#A9BDA4] px-2 py-0.5 font-mono text-[10px] text-[#203E2C] font-semibold">
                  {notifications.data?.filter((n) => n.status === "pending").length ?? 0} new
                </span>
              </div>
              <p className="text-xs text-[#4D6453] mt-0.5">{t("realtimeUpdates")}</p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/notifications"
                className="text-xs font-semibold text-[#426B50] hover:underline mr-2 hidden sm:inline"
              >
                {t("viewFullHistory")} →
              </Link>

              <button
                onClick={() => setNotificationsExpanded((prev) => !prev)}
                className="px-2.5 py-1 rounded-lg border border-[#A9BDA4] bg-[#D2DFCC]/60 text-xs font-medium text-[#203E2C] hover:bg-[#B7C9AE] transition-colors"
                aria-label="Toggle notifications panel"
              >
                {notificationsExpanded ? t("minimizeQueue") : t("expandQueue")}
              </button>
            </div>
          </div>

          {notificationsExpanded && (
            <div className="mt-3 space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {notifications.isLoading && (
                <div className="rounded-xl bg-[#D2DFCC]/40 p-4 text-center">
                  <p className="text-xs text-[#4D6453] animate-pulse">Loading notifications...</p>
                </div>
              )}

              {!notifications.isLoading && notifications.data?.length === 0 && (
                <div className="rounded-xl bg-[#D2DFCC]/40 p-6 text-center">
                  <p className="text-xs text-[#4D6453]">No recent notifications.</p>
                </div>
              )}

              {notifications.data?.slice(0, 10).map((notification) => {
                const isNew = notification.status === "pending";

                return (
                  <div
                    key={notification.id}
                    className={`rounded-xl p-3.5 border transition-colors ${
                      isNew
                        ? "border-[#426B50] bg-[#426B50]/10"
                        : "border-[#A9BDA4]/60 bg-[#D2DFCC]/30"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`size-2 rounded-full ${
                              isNew ? "bg-[#2D6A4F]" : "bg-[#4D6453]/40"
                            }`}
                          />
                          <p className="font-semibold text-xs text-[#203E2C]">
                            {notification.title ?? "Procurement Alert"}
                          </p>
                        </div>
                        <p className="mt-1 text-xs text-[#4D6453] leading-relaxed">
                          {notification.message}
                        </p>
                        <p className="mt-1 font-mono text-[9px] text-[#4D6453]/80">
                          {new Date(notification.created_at).toLocaleString()}
                        </p>
                      </div>

                      {isNew && (
                        <button
                          onClick={() => markNotificationRead.mutate(notification.id)}
                          disabled={markNotificationRead.isPending}
                          className="shrink-0 px-2.5 py-1 rounded-lg border border-[#A9BDA4] bg-[#E3EBDD] text-[11px] font-semibold text-[#203E2C] hover:bg-[#426B50] hover:text-white transition-colors disabled:opacity-50"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* =================================================
            PROCUREMENT APPOINTMENT PROGRESS STATUS (STEP FLOW)
        ================================================= */}
        {myBooking && (
          <section className="rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-5 shadow-xs">
            <h2 className="text-base font-bold text-[#203E2C] mb-3">
              {t("govProcurement")} {t("status")}
            </h2>
            <div className="grid gap-2 sm:grid-cols-4">
              {STATUS_FLOW.map((status) => {
                const currentIndex = STATUS_FLOW.indexOf(myBooking.status);
                const statusIndex = STATUS_FLOW.indexOf(status);
                const done = statusIndex <= currentIndex;

                return (
                  <div
                    key={status}
                    className={`rounded-xl p-3 border ${
                      done
                        ? "bg-[#426B50] text-white border-[#426B50]"
                        : "bg-[#D2DFCC]/40 text-[#4D6453] border-[#A9BDA4]/50"
                    }`}
                  >
                    <p className="font-mono text-[10px] uppercase opacity-75">
                      Step {statusIndex + 1}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold">{STATUS_LABEL[status]}</p>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}

// =================================================
// STAT COMPONENT (Botanical Green Styled)
// =================================================

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex-1 rounded-xl bg-[#D2DFCC]/60 border border-[#A9BDA4]/60 p-3 text-center">
      <p className="font-mono text-[10px] uppercase text-[#4D6453] truncate">{label}</p>
      <p className="mt-1 font-mono text-xl font-bold text-[#203E2C]">{value}</p>
    </div>
  );
}
