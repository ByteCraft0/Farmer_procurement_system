import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Package, Truck, CheckCircle, FileDown, MessageSquare, AlertCircle } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { useSession } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import {
  fetchOrders,
  updateOrderStatus,
  updateOrderPaymentStatus,
  type Order,
} from "@/lib/marketplaceApi";
import { triggerCelebrationBurst } from "@/lib/motion";

export const Route = createFileRoute("/orders")({
  head: () => ({
    meta: [
      { title: "My Orders & Delivery Tracking — AGRONEX" },
      {
        name: "description",
        content: "Track order fulfillment, payment status, and delivery milestones.",
      },
    ],
  }),
  component: OrdersPage,
});

function OrdersPage() {
  const { user } = useSession();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const [filterStatus, setFilterStatus] = useState("all");

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["orders_list"],
    queryFn: fetchOrders,
    enabled: !!user,
    refetchInterval: 5000,
  });

  const filteredOrders = orders.filter((o) => {
    if (filterStatus === "all") return true;
    return o.order_status === filterStatus;
  });

  async function handleStatusChange(orderId: number, nextStatus: string) {
    try {
      await updateOrderStatus(orderId, nextStatus);
      toast.success(`${t("orderStatus")}: ${nextStatus}`);
      if (nextStatus === "delivered" || nextStatus === "confirmed") {
        triggerCelebrationBurst();
      }
      queryClient.invalidateQueries({ queryKey: ["orders_list"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update status");
    }
  }

  async function handlePaymentStatusChange(orderId: number, newPayStatus: string) {
    try {
      await updateOrderPaymentStatus(orderId, newPayStatus);
      toast.success(t("paymentStatus"));
      if (newPayStatus === "paid") {
        triggerCelebrationBurst();
      }
      queryClient.invalidateQueries({ queryKey: ["orders_list"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update payment status");
    }
  }

  function downloadOrderReceipt(order: Order) {
    const text = `
========================================
AGRONEX AGRICULTURAL PROCUREMENT RECEIPT
========================================
Order Number:    ${order.order_number}
Date Confirmed:  ${order.confirmed_at || order.created_at}
Crop Produce:    ${order.crop_name}
Quantity:        ${order.quantity} ${order.unit}
Unit Price:      ₹${order.unit_price} / ${order.unit}
Total Amount:    ₹${Number(order.total_price).toLocaleString("en-IN")}
Delivery Mode:   ${order.delivery_mode.toUpperCase()}
Destination:     ${order.delivery_address || "Farmgate Pickup"}
Order Status:    ${order.order_status.toUpperCase()}
Payment Status:  ${order.payment_status.toUpperCase()}

SELLER DETAILS:
Farmer:          ${order.farmer_name || "Verified Farmer"} (${order.farmer_code || ""})

BUYER DETAILS:
Buyer:           ${order.buyer_name || "Verified Buyer"} (${order.buyer_role || ""})

Notice: This is a verified platform procurement record from AGRONEX.
========================================
`;
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Receipt_${order.order_number}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Receipt downloaded!");
  }

  const isFarmer = user?.role === "farmer";

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <section className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-block rounded-full bg-[#426B50]/10 border border-[#426B50]/20 px-3 py-0.5 text-[11px] font-semibold text-[#426B50] uppercase tracking-wider">
              {t("trackDeliveries")}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#203E2C] tracking-tight">
              {t("myOrders")}
            </h1>
            <p className="text-xs sm:text-sm text-[#4D6453] max-w-xl">{t("buyerSectionDesc")}</p>
          </div>

          {/* Filter Status */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "all", label: "all" },
              { id: "confirmed", label: "confirmed" },
              { id: "in_transit", label: "inTransit" },
              { id: "delivered", label: "delivered" },
              { id: "completed", label: "completed" },
              { id: "cancelled", label: "cancelled" },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setFilterStatus(s.id)}
                className={`rounded-full px-3 py-1 text-xs transition-colors ${
                  filterStatus === s.id
                    ? "bg-[#426B50] font-semibold text-[#E3EBDD] shadow-sm"
                    : "border border-[#A9BDA4]/60 bg-[#D2DFCC]/40 text-[#4D6453] hover:bg-[#D2DFCC] hover:text-[#203E2C]"
                }`}
              >
                {t(s.label)}
              </button>
            ))}
          </div>
        </section>

        {/* Orders List */}
        {isLoading ? (
          <div className="flex h-48 items-center justify-center rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90">
            <span className="text-xs text-[#4D6453] animate-pulse">...</span>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-12 text-center space-y-3">
            <span className="text-4xl">📦</span>
            <h3 className="text-lg font-bold text-[#203E2C]">{t("noListingsFound")}</h3>
            <p className="text-xs text-[#4D6453] max-w-md mx-auto">{t("buyerSectionDesc")}</p>
            <Link
              to="/marketplace"
              className="inline-block rounded-xl bg-[#426B50] px-4 py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm"
            >
              {t("browseMarket")}
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/95 p-5 shadow-sm flex flex-col lg:flex-row justify-between gap-5"
              >
                {/* Left Overview */}
                <div className="space-y-2.5 flex-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-[#426B50]">
                      {order.order_number}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        order.order_status === "completed"
                          ? "bg-emerald-500/15 text-emerald-800 border border-emerald-500/30"
                          : order.order_status === "cancelled"
                            ? "bg-red-500/15 text-red-800 border border-red-500/30"
                            : "bg-[#426B50]/15 text-[#426B50] border border-[#426B50]/30"
                      }`}
                    >
                      {order.order_status === "in_transit"
                        ? t("inTransit")
                        : order.order_status === "delivered"
                          ? t("delivered")
                          : order.order_status === "completed"
                            ? t("completed")
                            : order.order_status === "cancelled"
                              ? t("cancelled")
                              : t("confirmed")}
                    </span>
                    <span className="rounded-full bg-[#D2DFCC]/60 px-2 py-0.5 text-[10px] font-mono text-[#4D6453] border border-[#A9BDA4]/40">
                      {t("paymentStatus")}: {order.payment_status.replace("_", " ")}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-[#203E2C]">{order.crop_name}</h3>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-xl bg-[#D2DFCC]/40 p-3 text-xs border border-[#A9BDA4]/40">
                    <div>
                      <span className="block text-[10px] text-[#4D6453] font-mono uppercase">
                        {t("quantity")}
                      </span>
                      <span className="font-semibold text-[#203E2C]">
                        {order.quantity} {order.unit}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#4D6453] font-mono uppercase">
                        {t("askingPricePerUnit")}
                      </span>
                      <span className="font-semibold text-[#203E2C]">
                        ₹{order.unit_price}/{order.unit}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#4D6453] font-mono uppercase">
                        {t("estimatedTotal")}
                      </span>
                      <span className="font-bold text-[#426B50]">
                        ₹{Number(order.total_price).toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#4D6453] font-mono uppercase">
                        {t("deliveryMode")}
                      </span>
                      <span className="font-semibold text-[#203E2C] capitalize">
                        {order.delivery_mode === "pickup" ? t("pickup") : t("delivery")}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-[#4D6453] space-y-0.5">
                    <div>
                      <span className="font-semibold text-[#203E2C]">
                        {isFarmer ? t("individualBuyer") : t("farmer")}:{" "}
                      </span>
                      <span>
                        {isFarmer
                          ? order.buyer_name || "Individual Buyer"
                          : `${order.farmer_name} (${order.farmer_code || ""})`}
                      </span>
                    </div>
                    {order.delivery_address && (
                      <div>
                        <span className="font-semibold text-[#203E2C]">{t("location")}: </span>
                        <span>{order.delivery_address}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Action & Status Stepper */}
                <div className="flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-[#A9BDA4]/30 pt-3 lg:pt-0 lg:pl-5 space-y-3 shrink-0 lg:w-64">
                  <div className="space-y-2">
                    <span className="font-mono text-[10px] uppercase text-[#4D6453]">
                      {t("orderStatus")}
                    </span>

                    {/* Status Advance Controls */}
                    {isFarmer && order.order_status === "confirmed" && (
                      <button
                        onClick={() => handleStatusChange(order.id, "in_transit")}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#426B50] py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm transition-all"
                      >
                        <Truck className="size-3.5" />
                        <span>{t("inTransit")}</span>
                      </button>
                    )}

                    {isFarmer && order.order_status === "in_transit" && (
                      <button
                        onClick={() => handleStatusChange(order.id, "delivered")}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#426B50] py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm transition-all"
                      >
                        <CheckCircle className="size-3.5" />
                        <span>{t("delivered")}</span>
                      </button>
                    )}

                    {!isFarmer && order.order_status === "delivered" && (
                      <button
                        onClick={() => handleStatusChange(order.id, "completed")}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#426B50] py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm transition-all"
                      >
                        <CheckCircle className="size-3.5" />
                        <span>{t("completed")}</span>
                      </button>
                    )}

                    {/* Cancellation for eligible confirmed orders */}
                    {order.order_status === "confirmed" && (
                      <button
                        onClick={() => {
                          if (
                            window.confirm(
                              "Are you sure you want to cancel this order? Reserved produce inventory will be immediately released back to the farmer.",
                            )
                          ) {
                            handleStatusChange(order.id, "cancelled");
                          }
                        }}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-500/20"
                      >
                        <AlertCircle className="size-3.5" />
                        <span>{t("cancel")}</span>
                      </button>
                    )}

                    {/* Payment status select */}
                    <div className="space-y-1 pt-1">
                      <label className="text-[10px] font-mono uppercase text-[#4D6453]">
                        {t("paymentStatus")}:
                      </label>
                      <select
                        value={order.payment_status}
                        onChange={(e) => handlePaymentStatusChange(order.id, e.target.value)}
                        className="w-full rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] px-2.5 py-1.5 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                      >
                        <option value="pending">{t("inQueue")}</option>
                        <option value="paid_at_counter">{t("paidAtCounter")}</option>
                        <option value="bank_transfer_pending">{t("bankTransfer")}</option>
                        <option value="settled">{t("settledComplete")}</option>
                      </select>
                    </div>
                  </div>

                  {/* Receipt & Chat Actions */}
                  <div className="flex gap-2 pt-2 border-t border-[#A9BDA4]/30">
                    <button
                      onClick={() => downloadOrderReceipt(order)}
                      className="flex-1 flex items-center justify-center gap-1 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 py-1.5 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC]"
                    >
                      <FileDown className="size-3.5" />
                      <span>Receipt</span>
                    </button>
                    <Link
                      to="/messages"
                      className="flex-1 flex items-center justify-center gap-1 rounded-xl bg-[#426B50]/15 border border-[#426B50]/30 py-1.5 text-xs font-semibold text-[#426B50] hover:bg-[#426B50]/25"
                    >
                      <MessageSquare className="size-3.5" />
                      <span>{t("messages")}</span>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
