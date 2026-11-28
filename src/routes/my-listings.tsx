import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import {
  Plus,
  Sparkles,
  Edit2,
  CheckCircle2,
  AlertTriangle,
  Eye,
  ShieldAlert,
  ArrowRight,
  Tag,
} from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { useSession } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import {
  fetchMyListings,
  createListing,
  updateListing,
  callListingAssistant,
  type CropListing,
} from "@/lib/marketplaceApi";

export const Route = createFileRoute("/my-listings")({
  head: () => ({
    meta: [
      { title: "My Crop Listings — AGRONEX" },
      {
        name: "description",
        content: "Publish and manage your agricultural produce for direct private sale.",
      },
    ],
  }),
  component: MyListingsPage,
});

const CROP_CATEGORIES = [
  { id: "grains", label: "Grains & Cereals" },
  { id: "pulses", label: "Pulses & Dal" },
  { id: "oilseeds", label: "Oilseeds" },
  { id: "vegetables", label: "Vegetables" },
  { id: "fruits", label: "Fruits" },
  { id: "spices", label: "Spices" },
  { id: "cash_crops", label: "Cash Crops" },
  { id: "other", label: "Other Produce" },
];

function MyListingsPage() {
  const { user, loading } = useSession();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [aiAssisting, setAiAssisting] = useState(false);

  // Form fields
  const [cropName, setCropName] = useState("");
  const [category, setCategory] = useState("grains");
  const [totalQuantity, setTotalQuantity] = useState("");
  const [unit, setUnit] = useState<"quintal" | "kg" | "metric_ton" | "bag">("quintal");
  const [askingPrice, setAskingPrice] = useState("");
  const [minOrderQty, setMinOrderQty] = useState("1");
  const [harvestDate, setHarvestDate] = useState("");
  const [qualityGrade, setQualityGrade] = useState("Grade A");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [locality, setLocality] = useState("");
  const [pincodeError, setPincodeError] = useState("");
  const [deliveryPreference, setDeliveryPreference] = useState<"pickup" | "delivery" | "both">(
    "both",
  );
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && (!user || user.role !== "farmer")) {
      toast.error("Only registered farmers can manage crop listings.");
      navigate({ to: "/auth" });
    }
  }, [user, loading, navigate]);

  const { data: listings = [], isLoading } = useQuery({
    queryKey: ["farmer_my_listings"],
    queryFn: fetchMyListings,
    enabled: !!user && user.role === "farmer",
  });

  function validatePincode(pin: string): boolean {
    return /^[1-9][0-9]{5}$/.test(pin.trim());
  }

  async function handleAiAssist() {
    if (!cropName.trim()) {
      toast.info("Please enter a crop name first (e.g. Wheat, Mustard, Soybean, Paddy).");
      return;
    }

    setAiAssisting(true);
    try {
      const res = await callListingAssistant(cropName, description, language);
      if (res?.reply) {
        setDescription(res.reply);
        toast.success("AI suggested description and parameters added!");
      }
    } catch {
      toast.error("AI assistant is momentarily busy. You can type manually.");
    } finally {
      setAiAssisting(false);
    }
  }

  async function handleSubmitListing(e: React.FormEvent) {
    e.preventDefault();
    if (
      !cropName.trim() ||
      !totalQuantity ||
      !askingPrice ||
      !district.trim() ||
      !state.trim() ||
      !pincode.trim()
    ) {
      toast.error("Please fill in all mandatory fields including 6-digit PIN code.");
      return;
    }

    if (!validatePincode(pincode)) {
      setPincodeError("Invalid PIN code. Must be a 6-digit Indian PIN code (e.g. 141001).");
      toast.error("Please enter a valid 6-digit Indian PIN code.");
      return;
    }
    setPincodeError("");

    setSaving(true);
    try {
      await createListing({
        crop_name: cropName.trim(),
        category,
        total_quantity: parseFloat(totalQuantity),
        unit,
        asking_price: parseFloat(askingPrice),
        min_order_quantity: parseFloat(minOrderQty) || 1,
        harvest_date: harvestDate || undefined,
        quality_grade: qualityGrade,
        location_district: district.trim(),
        location_state: state.trim(),
        location_pincode: pincode.trim(),
        location_locality: locality.trim() || undefined,
        delivery_preference: deliveryPreference,
        description: description.trim() || undefined,
      });

      toast.success("Crop listing published to Private Marketplace!");
      setShowCreateModal(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ["farmer_my_listings"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to publish listing");
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setCropName("");
    setCategory("grains");
    setTotalQuantity("");
    setAskingPrice("");
    setMinOrderQty("1");
    setHarvestDate("");
    setQualityGrade("Grade A");
    setPincode("");
    setLocality("");
    setPincodeError("");
    setDescription("");
  }

  async function toggleStatus(listing: CropListing) {
    const nextStatus = listing.status === "active" ? "inactive" : "active";
    try {
      await updateListing(listing.id, { status: nextStatus });
      toast.success(`Listing set to ${nextStatus}`);
      queryClient.invalidateQueries({ queryKey: ["farmer_my_listings"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Header */}
        <section className="rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#4D6453]">
              {t("producerSectionTitle")}
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-[#203E2C]">{t("myCropListings")}</h1>
            <p className="text-xs text-[#4D6453] max-w-xl">{t("step1Desc")}</p>
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#426B50] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#426B50]/90 transition-colors shrink-0"
          >
            <Plus className="size-4" />
            <span>{t("createNewListing")}</span>
          </button>
        </section>

        {/* Listings Table / Grid */}
        {isLoading ? (
          <div className="flex h-48 items-center justify-center rounded-2xl bg-[#E3EBDD] border border-[#A9BDA4]">
            <span className="text-xs text-[#4D6453] animate-pulse">Loading your listings...</span>
          </div>
        ) : listings.length === 0 ? (
          <div className="rounded-2xl bg-[#E3EBDD] border border-[#A9BDA4] p-10 text-center space-y-3">
            <span className="text-3xl">🌾</span>
            <h3 className="text-base font-bold text-[#203E2C]">{t("noListingsFound")}</h3>
            <p className="text-xs text-[#4D6453] max-w-md mx-auto">{t("producerSectionDesc")}</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="rounded-xl bg-[#426B50] px-4 py-2 text-xs font-semibold text-white hover:bg-[#426B50]/90 transition-colors"
            >
              {t("createNewListing")}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {listings.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-5 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow"
              >
                <div className="space-y-3">
                  {/* Category Image & Badges */}
                  <div className="h-28 w-full rounded-xl bg-[#D2DFCC] overflow-hidden border border-[#A9BDA4]/50 flex items-center justify-center">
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

                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-[#B7C9AE] px-2 py-0.5 text-[10px] font-mono text-[#203E2C]">
                      {item.category}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        item.status === "active"
                          ? "bg-[#2D6A4F]/15 text-[#2D6A4F] border border-[#2D6A4F]/30"
                          : "bg-[#B7C9AE]/60 text-[#4D6453]"
                      }`}
                    >
                      {item.status === "active" ? t("active") : t("inactive")}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-[#203E2C] truncate">
                      {item.crop_name}
                    </h3>
                    <div className="mt-0.5 text-[#426B50] font-bold text-lg font-mono">
                      ₹{Number(item.asking_price).toLocaleString("en-IN")}{" "}
                      <span className="text-xs text-[#4D6453] font-normal font-sans">
                        / {item.unit}
                      </span>
                    </div>
                  </div>

                  {/* Stock Breakdown */}
                  <div className="rounded-xl bg-[#D2DFCC]/60 p-3 text-xs border border-[#A9BDA4]/60 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#4D6453]">{t("totalHarvested")}:</span>
                      <span className="font-semibold text-[#203E2C]">
                        {item.total_quantity} {item.unit}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#2D6A4F]">{t("availableForSale")}:</span>
                      <span className="font-semibold text-[#2D6A4F]">
                        {item.available_quantity} {item.unit}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#9D0208]">{t("reservedInOrders")}:</span>
                      <span className="font-semibold text-[#9D0208]">
                        {item.reserved_quantity} {item.unit}
                      </span>
                    </div>
                  </div>

                  {/* Location & PIN */}
                  <div className="flex items-center justify-between text-[11px] text-[#4D6453] border-t border-[#A9BDA4]/50 pt-2">
                    <span className="truncate">
                      📍 {item.location_locality ? `${item.location_locality}, ` : ""}
                      {item.location_district}, {item.location_state}
                    </span>
                    <span className="rounded bg-[#B7C9AE] px-1.5 py-0.5 font-mono text-[10px] text-[#203E2C] shrink-0">
                      PIN: {item.location_pincode || "141001"}
                    </span>
                  </div>

                  {/* Pending Requests Alert */}
                  {Number(item.pending_requests_count) > 0 && (
                    <Link
                      to="/requests"
                      className="flex items-center justify-between rounded-xl bg-[#426B50]/15 border border-[#426B50]/30 px-3 py-2 text-xs text-[#426B50] font-semibold hover:bg-[#426B50]/25"
                    >
                      <span>
                        ⚡ {item.pending_requests_count} {t("incomingRequests")}
                      </span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  )}
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-[#A9BDA4]/50 flex items-center justify-between">
                  <span className="text-[10px] font-mono text-[#4D6453]">
                    {t("qualityGrade")}: {item.quality_grade}
                  </span>
                  <button
                    onClick={() => toggleStatus(item)}
                    className="rounded-lg border border-[#A9BDA4] bg-[#D2DFCC]/60 px-2.5 py-1 text-xs font-medium text-[#203E2C] hover:bg-[#B7C9AE] transition-colors"
                  >
                    {item.status === "active" ? t("deactivate") : t("activate")}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Listing Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-xl rounded-2xl border border-[#A9BDA4] bg-[#E3EBDD] p-6 shadow-2xl my-8 space-y-4">
            <div className="flex items-center justify-between border-b border-[#A9BDA4]/60 pb-3">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#4D6453]">
                  {t("producerSectionTitle")}
                </span>
                <h3 className="text-lg font-bold text-[#203E2C]">{t("createNewListing")}</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-[#4D6453] hover:text-[#203E2C] hover:bg-[#B7C9AE]/50"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitListing} className="space-y-3.5 text-xs">
              {/* Crop Name & AI Button */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-[#4D6453]">
                    {t("cropName")} *
                  </label>
                  <button
                    type="button"
                    onClick={handleAiAssist}
                    disabled={aiAssisting}
                    className="flex items-center gap-1 text-[11px] text-[#426B50] font-semibold hover:underline"
                  >
                    <Sparkles className="size-3" />
                    {aiAssisting ? "Generating..." : t("aiAssistant")}
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={cropName}
                  onChange={(e) => setCropName(e.target.value)}
                  placeholder="e.g. Sharbati Wheat, Chana (Gram), Mustard, Basmati Rice"
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3.5 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                />
              </div>

              {/* Category & Unit */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                    {t("cropCategory")} *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                  >
                    {CROP_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                    {t("unitDisplay")} *
                  </label>
                  <select
                    value={unit}
                    onChange={(e) =>
                      setUnit(e.target.value as "quintal" | "kg" | "metric_ton" | "bag")
                    }
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                  >
                    <option value="quintal">Quintal (100 kg)</option>
                    <option value="kg">Kilogram (kg)</option>
                    <option value="metric_ton">Metric Ton (1,000 kg)</option>
                    <option value="bag">Standard Bag (50 kg)</option>
                  </select>
                </div>
              </div>

              {/* Quantity & Asking Price */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                    {t("availableQty")} *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    value={totalQuantity}
                    onChange={(e) => setTotalQuantity(e.target.value)}
                    placeholder="e.g. 100"
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3.5 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                    {t("askingPriceLabel")} *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    value={askingPrice}
                    onChange={(e) => setAskingPrice(e.target.value)}
                    placeholder="e.g. 2800"
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3.5 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                  />
                </div>
              </div>

              {/* MOQ & Quality Grade */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                    {t("minOrderQty")}
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={minOrderQty}
                    onChange={(e) => setMinOrderQty(e.target.value)}
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3.5 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                    {t("qualityGrade")}
                  </label>
                  <select
                    value={qualityGrade}
                    onChange={(e) => setQualityGrade(e.target.value)}
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                  >
                    <option value="Grade A">Grade A (Premium / Clean)</option>
                    <option value="Grade B">Grade B (Standard)</option>
                    <option value="Grade C">Grade C (Commercial)</option>
                    <option value="Organic Certified">Organic Certified</option>
                  </select>
                </div>
              </div>

              {/* Location: District, State */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                    {t("district")} *
                  </label>
                  <input
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="e.g. Ludhiana"
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3.5 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                    State *
                  </label>
                  <input
                    type="text"
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="e.g. Punjab"
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3.5 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                  />
                </div>
              </div>

              {/* PIN Code & Locality */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                    {t("locationPincode")} (6 Digits) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "");
                      setPincode(val);
                      if (val.length === 6 && !validatePincode(val)) {
                        setPincodeError("Invalid PIN code (first digit must be 1-9).");
                      } else {
                        setPincodeError("");
                      }
                    }}
                    placeholder="141001"
                    className={`w-full rounded-xl border ${
                      pincodeError ? "border-red-500" : "border-[#A9BDA4]"
                    } bg-[#D2DFCC]/50 px-3.5 py-2 font-mono text-xs text-[#203E2C] outline-none focus:border-[#426B50]`}
                  />
                  {pincodeError ? (
                    <p className="mt-1 text-[10px] text-red-600">{pincodeError}</p>
                  ) : (
                    <p className="mt-1 text-[10px] text-[#4D6453]">Mandatory 6-digit postal code</p>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                    {t("locality")}
                  </label>
                  <input
                    type="text"
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder="e.g. Mandi road"
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3.5 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                  />
                </div>
              </div>

              {/* Delivery Preference */}
              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                  {t("deliveryMode")}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["pickup", "delivery", "both"] as const).map((pref) => (
                    <button
                      key={pref}
                      type="button"
                      onClick={() => setDeliveryPreference(pref)}
                      className={`rounded-xl py-2 text-xs font-semibold border capitalize transition-colors ${
                        deliveryPreference === pref
                          ? "border-[#426B50] bg-[#426B50] text-white"
                          : "border-[#A9BDA4] bg-[#D2DFCC]/40 text-[#203E2C]"
                      }`}
                    >
                      {pref === "both"
                        ? t("both")
                        : pref === "pickup"
                          ? t("pickup")
                          : t("delivery")}
                    </button>
                  ))}
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-[11px] font-semibold text-[#4D6453] mb-1">
                  {t("description")}
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Harvest moisture level, bagging, or harvest date..."
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/50 px-3 py-2 text-xs text-[#203E2C] outline-none focus:border-[#426B50]"
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-3 border-t border-[#A9BDA4]/60">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="w-1/3 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/60 py-2 text-xs font-semibold text-[#203E2C] hover:bg-[#B7C9AE]"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-2/3 rounded-xl bg-[#426B50] py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#426B50]/90 disabled:opacity-50"
                >
                  {saving ? "Publishing..." : t("publishCrop")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
