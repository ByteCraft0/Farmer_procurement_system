import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  Search,
  MapPin,
  Truck,
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  X,
  Info,
  CheckCircle2,
  Eye,
  ShieldCheck,
  RotateCcw,
  Send,
  MessageSquare,
} from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { useSession } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { fetchListings, submitPurchaseRequest, type CropListing } from "@/lib/marketplaceApi";
import { triggerCelebrationBurst } from "@/lib/motion";
import { convertUnits } from "@/lib/units";

export const Route = createFileRoute("/marketplace")({
  head: () => ({
    meta: [
      { title: "Direct Farmer-to-Buyer Marketplace — AGRONEX" },
      {
        name: "description",
        content: "Discover fresh crops directly from verified farmers without intermediaries.",
      },
    ],
  }),
  component: MarketplacePage,
});

const CATEGORIES = [
  { id: "all", key: "allCategories" },
  { id: "grains", key: "grains" },
  { id: "pulses", key: "pulses" },
  { id: "oilseeds", key: "oilseeds" },
  { id: "vegetables", key: "vegetables" },
  { id: "fruits", key: "fruits" },
  { id: "spices", key: "spices" },
  { id: "cash_crops", key: "cashCrops" },
] as const;

const CATEGORY_IMAGES: Record<string, string> = {
  grains: "/images/crops/wheat-harvest.svg",
  pulses: "/images/crops/pulses-chana.svg",
  oilseeds: "/images/crops/oilseeds-mustard.svg",
  vegetables: "/images/crops/vegetables-fresh.svg",
  fruits: "/images/crops/vegetables-fresh.svg",
  spices: "/images/crops/oilseeds-mustard.svg",
  cash_crops: "/images/crops/paddy-rice.svg",
};

function MarketplacePage() {
  const { user } = useSession();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [pincodeFilter, setPincodeFilter] = useState("");
  const [districtFilter, setDistrictFilter] = useState("");
  const [unitFilter, setUnitFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [displayUnit, setDisplayUnit] = useState<"original" | "quintal" | "kg" | "metric_ton">(
    "original",
  );
  const [page, setPage] = useState(1);

  // Modal State
  const [selectedListing, setSelectedListing] = useState<CropListing | null>(null);
  const [purchaseStep, setPurchaseStep] = useState<1 | 2 | 3 | 4>(1);
  const [purchaseMode, setPurchaseMode] = useState<"asking_price" | "negotiate">("asking_price");
  const [requestQty, setRequestQty] = useState("");
  const [offeredPrice, setOfferedPrice] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<"pickup" | "delivery">("pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [buyerNotes, setBuyerNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Role booleans
  const isFarmer = user?.role === "farmer";
  const isBuyer = user?.role === "individual_buyer" || user?.role === "enterprise_buyer";
  const isGuest = !user;

  function handleClearFilters() {
    setSearch("");
    setSelectedCategory("all");
    setGradeFilter("all");
    setPincodeFilter("");
    setDistrictFilter("");
    setUnitFilter("all");
    setSort("newest");
    setMinPrice("");
    setMaxPrice("");
    setDisplayUnit("original");
    setPage(1);
  }

  const hasActiveFilters = Boolean(
    search ||
    selectedCategory !== "all" ||
    gradeFilter !== "all" ||
    pincodeFilter ||
    districtFilter ||
    unitFilter !== "all" ||
    minPrice ||
    maxPrice ||
    displayUnit !== "original",
  );

  // Fetch listings with query
  const { data, isLoading } = useQuery({
    queryKey: [
      "marketplace_listings",
      search,
      selectedCategory,
      gradeFilter,
      pincodeFilter,
      districtFilter,
      unitFilter,
      sort,
      minPrice,
      maxPrice,
      page,
    ],
    queryFn: () =>
      fetchListings({
        search,
        category: selectedCategory,
        grade: gradeFilter,
        pincode: pincodeFilter,
        district: districtFilter,
        unit: unitFilter,
        sort,
        min_price: minPrice,
        max_price: maxPrice,
        page,
        limit: 9,
      }),
  });

  const listings = data?.listings || [];
  const pagination = data?.pagination || { page: 1, limit: 9, total: 0, totalPages: 1 };

  function openListingModal(listing: CropListing) {
    setSelectedListing(listing);
    setPurchaseStep(1);
    setPurchaseMode("asking_price");
    setRequestQty(String(listing.min_order_quantity));
    setOfferedPrice(String(listing.asking_price));
    setDeliveryMode(listing.delivery_preference === "delivery" ? "delivery" : "pickup");
    setDeliveryAddress("");
    setBuyerNotes("");
  }

  function handleModeChange(mode: "asking_price" | "negotiate") {
    setPurchaseMode(mode);
    if (!selectedListing) return;
    if (mode === "asking_price") {
      setOfferedPrice(String(selectedListing.asking_price));
    }
  }

  function applyQuantityPreset(ratio: number) {
    if (!selectedListing) return;
    if (ratio === 0) {
      setRequestQty(String(selectedListing.min_order_quantity));
    } else {
      const calculated = Math.max(
        selectedListing.min_order_quantity,
        Math.min(
          selectedListing.available_quantity,
          Math.round(selectedListing.available_quantity * ratio * 10) / 10,
        ),
      );
      setRequestQty(String(calculated));
    }
  }

  function validateStep1(): boolean {
    if (!selectedListing) return false;
    const qty = parseFloat(requestQty);
    const price = parseFloat(offeredPrice);

    if (isNaN(qty) || qty < selectedListing.min_order_quantity) {
      toast.error(
        `${t("minOrderQuantity")} ${selectedListing.min_order_quantity} ${selectedListing.unit}`,
      );
      return false;
    }

    if (qty > selectedListing.available_quantity) {
      toast.error(
        `${t("quantity")} ${t("availableForSale")} (${selectedListing.available_quantity} ${selectedListing.unit})`,
      );
      return false;
    }

    if (isNaN(price) || price <= 0) {
      toast.error(t("askingPricePerUnit"));
      return false;
    }

    return true;
  }

  function handleProceedToStep2() {
    if (validateStep1()) {
      setPurchaseStep(2);
    }
  }

  function handleProceedToStep3() {
    if (deliveryMode === "delivery" && !deliveryAddress.trim()) {
      toast.error(t("enterPincode") + " / " + t("location"));
      return;
    }
    setPurchaseStep(3);
  }

  async function handleSendPurchaseRequest(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!selectedListing) return;

    if (!validateStep1()) return;

    if (deliveryMode === "delivery" && !deliveryAddress.trim()) {
      toast.error(t("enterPincode") + " / " + t("location"));
      return;
    }

    setSubmitting(true);
    try {
      await submitPurchaseRequest({
        listing_id: selectedListing.id,
        quantity: parseFloat(requestQty),
        offered_price: parseFloat(offeredPrice),
        delivery_mode: deliveryMode,
        delivery_address: deliveryAddress.trim() || undefined,
        buyer_notes: buyerNotes.trim() || undefined,
      });

      triggerCelebrationBurst();
      queryClient.invalidateQueries({ queryKey: ["marketplace_listings"] });
      setPurchaseStep(4);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit purchase request");
    } finally {
      setSubmitting(false);
    }
  }

  const parsedQty = parseFloat(requestQty) || 0;
  const parsedPrice = parseFloat(offeredPrice) || 0;
  const computedTotal = parsedQty * parsedPrice;
  const priceDifference = selectedListing ? parsedPrice - selectedListing.asking_price : 0;
  const priceDiffPercent =
    selectedListing && selectedListing.asking_price > 0
      ? Math.round((priceDifference / selectedListing.asking_price) * 100)
      : 0;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Marketplace Header Card */}
        <section className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-2xl">
              <span className="inline-block rounded-full bg-[#426B50]/10 border border-[#426B50]/20 px-3 py-0.5 text-[11px] font-semibold text-[#426B50] uppercase tracking-wider">
                {t("produceMarketplace")}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#203E2C] tracking-tight">
                {t("browseMarket")}
              </h1>
              <p className="text-xs sm:text-sm text-[#4D6453]">{t("buyerSectionDesc")}</p>
            </div>

            {/* Quick action buttons depending on role */}
            <div className="flex flex-wrap items-center gap-2.5">
              {isFarmer && (
                <>
                  <Link
                    to="/my-listings"
                    className="flex items-center gap-2 rounded-xl bg-[#426B50] px-4 py-2.5 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm transition-all"
                  >
                    <span>+ {t("createNewListing")}</span>
                  </Link>
                  <Link
                    to="/requests"
                    className="flex items-center gap-2 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 px-3.5 py-2.5 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC]"
                  >
                    <span>{t("incomingRequests")}</span>
                  </Link>
                </>
              )}

              {isBuyer && (
                <Link
                  to="/requests"
                  className="flex items-center gap-2 rounded-xl bg-[#426B50] px-4 py-2.5 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm transition-all"
                >
                  <ShoppingCart className="size-4" />
                  <span>{t("myPurchaseRequests")}</span>
                </Link>
              )}

              {isGuest && (
                <Link
                  to="/auth"
                  className="flex items-center gap-2 rounded-xl bg-[#426B50] px-4 py-2.5 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm transition-all"
                >
                  <span>{t("signIn")}</span>
                </Link>
              )}
            </div>
          </div>

          {/* Role notification banner for Farmers */}
          {isFarmer && (
            <div className="mt-4 flex items-center gap-3 rounded-xl bg-[#B7C9AE]/30 border border-[#89A383]/40 px-4 py-2.5 text-xs text-[#203E2C]">
              <Info className="size-4 shrink-0 text-[#426B50]" />
              <span>
                <strong>{t("farmerHub")}:</strong> {t("producerSectionDesc")}{" "}
                <Link to="/my-listings" className="underline font-semibold text-[#426B50]">
                  {t("myCropListings")}
                </Link>
                .
              </span>
            </div>
          )}

          {/* Search & Filter Controls */}
          <div className="mt-6 space-y-3 pt-5 border-t border-[#A9BDA4]/40">
            {/* Primary Search Bar Row */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              {/* Search Input */}
              <div className="relative md:col-span-6">
                <Search className="absolute left-3.5 top-3 size-4 text-[#4D6453]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder={t("searchProduce")}
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 pl-10 pr-4 py-2 text-xs text-[#203E2C] placeholder:text-[#4D6453]/60 focus:border-[#426B50] focus:ring-1 focus:ring-[#426B50] focus:outline-none"
                />
              </div>

              {/* PIN Code Filter */}
              <div className="relative md:col-span-3">
                <MapPin className="absolute left-3.5 top-3 size-4 text-[#4D6453]" />
                <input
                  type="text"
                  maxLength={6}
                  value={pincodeFilter}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/\D/g, "");
                    setPincodeFilter(cleaned);
                    setPage(1);
                  }}
                  placeholder={`${t("pincode")} (e.g. 141001)`}
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 pl-10 pr-3 py-2 text-xs font-mono text-[#203E2C] placeholder:text-[#4D6453]/60 focus:border-[#426B50] focus:ring-1 focus:ring-[#426B50] focus:outline-none"
                />
              </div>

              {/* District Filter */}
              <div className="relative md:col-span-3">
                <input
                  type="text"
                  value={districtFilter}
                  onChange={(e) => {
                    setDistrictFilter(e.target.value);
                    setPage(1);
                  }}
                  placeholder={`${t("district")} (e.g. Sehore, Karnal)`}
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] placeholder:text-[#4D6453]/60 focus:border-[#426B50] focus:ring-1 focus:ring-[#426B50] focus:outline-none"
                />
              </div>
            </div>

            {/* Granular Parameters Row: Grade, Sourcing Unit, Price Range, Sort */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3">
              {/* Quality Grade */}
              <div className="md:col-span-3">
                <select
                  value={gradeFilter}
                  onChange={(e) => {
                    setGradeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] px-3 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                >
                  <option value="all">{t("gradeAll")}</option>
                  <option value="Grade A">{t("gradeA")}</option>
                  <option value="Grade B">{t("gradeB")}</option>
                  <option value="Grade C">{t("gradeC")}</option>
                  <option value="Ungraded">{t("gradeUngraded")}</option>
                </select>
              </div>

              {/* Sourcing Unit */}
              <div className="md:col-span-3">
                <select
                  value={unitFilter}
                  onChange={(e) => {
                    setUnitFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] px-3 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                >
                  <option value="all">{t("unitDisplay")}: All</option>
                  <option value="quintal">{t("unitQuintal")}</option>
                  <option value="kg">{t("unitKg")}</option>
                  <option value="metric_ton">{t("unitTonne")}</option>
                </select>
              </div>

              {/* Price Range */}
              <div className="flex items-center gap-2 md:col-span-3">
                <input
                  type="number"
                  value={minPrice}
                  onChange={(e) => {
                    setMinPrice(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Min ₹"
                  className="w-1/2 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3 py-2 text-xs text-[#203E2C] placeholder:text-[#4D6453]/60 focus:border-[#426B50] focus:outline-none"
                />
                <span className="text-[#4D6453]">-</span>
                <input
                  type="number"
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Max ₹"
                  className="w-1/2 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3 py-2 text-xs text-[#203E2C] placeholder:text-[#4D6453]/60 focus:border-[#426B50] focus:outline-none"
                />
              </div>

              {/* Sort By */}
              <div className="md:col-span-3">
                <select
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] px-3 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                >
                  <option value="newest">{t("sortNewest")}</option>
                  <option value="price_asc">{t("sortPriceLow")}</option>
                  <option value="price_desc">{t("sortPriceHigh")}</option>
                  <option value="quantity_desc">{t("sortQtyHigh")}</option>
                </select>
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    setPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs transition-colors ${
                    selectedCategory === cat.id
                      ? "bg-[#426B50] text-[#E3EBDD] font-semibold shadow-sm"
                      : "border border-[#A9BDA4]/60 bg-[#D2DFCC]/40 text-[#4D6453] hover:bg-[#D2DFCC] hover:text-[#203E2C]"
                  }`}
                >
                  {t(cat.key)}
                </button>
              ))}
            </div>

            {/* Active Status, Unit Invariance Switcher & Clear Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#A9BDA4]/30 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[#4D6453]">
                  {t("showingResults")}{" "}
                  <strong className="text-[#203E2C]">{listings.length}</strong> /{" "}
                  <strong className="text-[#203E2C]">{pagination.total}</strong>
                </span>
                {hasActiveFilters && (
                  <span className="rounded bg-[#426B50]/15 px-2 py-0.5 text-[10px] font-semibold text-[#426B50]">
                    {t("active")}
                  </span>
                )}
              </div>

              {/* Unit Invariance Display Switcher */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#4D6453]">{t("unitDisplay")}:</span>
                <div className="inline-flex rounded-xl bg-[#D2DFCC]/60 p-1 border border-[#A9BDA4]/60 text-[11px]">
                  {(
                    [
                      { id: "original", label: t("originalUnit") },
                      { id: "quintal", label: t("unitQuintal") },
                      { id: "kg", label: t("unitKg") },
                      { id: "metric_ton", label: t("unitTonne") },
                    ] as const
                  ).map((u) => (
                    <button
                      key={u.id}
                      onClick={() => setDisplayUnit(u.id)}
                      className={`rounded-lg px-2.5 py-0.5 font-medium transition-colors ${
                        displayUnit === u.id
                          ? "bg-[#426B50] text-[#E3EBDD] font-semibold"
                          : "text-[#4D6453] hover:text-[#203E2C]"
                      }`}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>

                {hasActiveFilters && (
                  <button
                    onClick={handleClearFilters}
                    className="flex items-center gap-1 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 px-2.5 py-1 text-[11px] text-[#4D6453] hover:bg-[#D2DFCC] hover:text-[#203E2C] transition-colors ml-1"
                    title={t("clearAllFilters")}
                  >
                    <RotateCcw className="size-3" />
                    <span>{t("clearFilters")}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Listings Grid with Skeleton Loading */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((sk) => (
              <div
                key={sk}
                className="flex flex-col justify-between rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-5 shadow-sm space-y-3"
              >
                <div className="h-32 w-full rounded-xl bg-[#D2DFCC]/70 animate-pulse" />
                <div className="h-5 w-3/4 rounded bg-[#D2DFCC]/70 animate-pulse" />
                <div className="h-6 w-1/3 rounded bg-[#D2DFCC]/70 animate-pulse" />
                <div className="h-14 w-full rounded-xl bg-[#D2DFCC]/50 animate-pulse" />
                <div className="h-8 w-full rounded-xl bg-[#D2DFCC]/70 animate-pulse" />
              </div>
            ))}
          </div>
        ) : listings.length === 0 ? (
          <div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/90 p-12 text-center space-y-3">
            <span className="text-4xl">🌾</span>
            <h3 className="text-lg font-bold text-[#203E2C]">{t("noListingsFound")}</h3>
            <p className="text-xs text-[#4D6453] max-w-md mx-auto">{t("buyerSectionDesc")}</p>
            {isFarmer && (
              <Link
                to="/my-listings"
                className="inline-block rounded-xl bg-[#426B50] px-4 py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C]"
              >
                + {t("createNewListing")}
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {listings.map((item) => {
              const converted = convertUnits(
                Number(item.available_quantity),
                Number(item.asking_price),
                item.unit,
                displayUnit,
              );
              const convertedMoq = convertUnits(
                Number(item.min_order_quantity),
                Number(item.asking_price),
                item.unit,
                displayUnit,
              );

              return (
                <div
                  key={item.id}
                  className="group flex flex-col justify-between rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/95 p-5 shadow-sm hover:shadow-md hover:border-[#426B50]/40 transition-all"
                >
                  <div>
                    {/* Visual Crop Image */}
                    <img
                      src={CATEGORY_IMAGES[item.category] || "/images/crops/wheat-harvest.svg"}
                      alt={item.crop_name}
                      className="h-32 w-full rounded-xl object-cover bg-[#D2DFCC]/60 mb-3"
                    />

                    {/* Top Badges */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="rounded-full bg-[#426B50]/10 border border-[#426B50]/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#426B50]">
                        {item.category}
                      </span>
                      <span className="rounded-full bg-[#89A383]/20 border border-[#89A383]/40 px-2.5 py-0.5 text-[10px] font-semibold text-[#203E2C]">
                        {item.quality_grade || "Grade A"}
                      </span>
                    </div>

                    {/* Crop Title & Price */}
                    <h3 className="text-lg font-bold text-[#203E2C] group-hover:text-[#426B50] transition-colors">
                      {item.crop_name}
                    </h3>

                    <div className="mt-1 flex flex-wrap items-baseline gap-1.5">
                      <span className="text-xl font-extrabold text-[#426B50]">
                        ₹{Number(converted.price).toLocaleString("en-IN")}
                      </span>
                      <span className="text-xs text-[#4D6453] font-mono">/ {converted.unit}</span>
                      {converted.isConverted && (
                        <span className="rounded bg-[#426B50]/10 border border-[#426B50]/20 px-1.5 py-0.2 text-[9px] font-mono text-[#426B50]">
                          Original: ₹{Number(item.asking_price).toLocaleString("en-IN")}/{item.unit}
                        </span>
                      )}
                    </div>

                    {/* Quantity & Stock details */}
                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#D2DFCC]/40 p-2.5 text-xs border border-[#A9BDA4]/40">
                      <div>
                        <span className="block text-[10px] uppercase font-mono text-[#4D6453]">
                          {t("availableForSale")}
                        </span>
                        <span className="font-semibold text-[#203E2C]">
                          {Number(converted.qty).toLocaleString("en-IN")} {converted.unit}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase font-mono text-[#4D6453]">
                          {t("minOrderQty")}
                        </span>
                        <span className="font-semibold text-[#203E2C]">
                          {Number(convertedMoq.qty).toLocaleString("en-IN")} {converted.unit}
                        </span>
                      </div>
                    </div>

                    {/* Location & Delivery */}
                    <div className="mt-3 space-y-1 text-xs text-[#4D6453]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <MapPin className="size-3.5 text-[#426B50] shrink-0" />
                        <span>
                          {item.location_locality ? `${item.location_locality}, ` : ""}
                          {item.location_district}, {item.location_state}
                        </span>
                        <span className="rounded bg-[#B7C9AE]/40 px-1.5 py-0.2 font-mono text-[9px] text-[#203E2C] shrink-0">
                          PIN: {item.location_pincode || "141001"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Truck className="size-3.5 text-[#426B50] shrink-0" />
                        <span className="capitalize">
                          {item.delivery_preference === "both"
                            ? t("both")
                            : item.delivery_preference === "delivery"
                              ? t("delivery")
                              : t("pickup")}
                        </span>
                      </div>
                    </div>

                    {/* Description */}
                    {item.description && (
                      <p className="mt-2 text-xs text-[#4D6453] line-clamp-2">{item.description}</p>
                    )}
                  </div>

                  {/* Card Action Button — Role Differentiated */}
                  <div className="mt-4 pt-3 border-t border-[#A9BDA4]/40 flex items-center justify-between">
                    <span className="font-mono text-[10px] text-[#4D6453]">
                      ID: {item.farmer_code}
                    </span>

                    {isFarmer ? (
                      <button
                        onClick={() => openListingModal(item)}
                        className="flex items-center gap-1.5 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 px-3 py-1.5 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC] transition-colors"
                      >
                        <Eye className="size-3.5 text-[#426B50]" />
                        <span>{t("viewDetails")}</span>
                      </button>
                    ) : isGuest ? (
                      <button
                        onClick={() => openListingModal(item)}
                        className="flex items-center gap-1.5 rounded-xl border border-[#426B50]/30 bg-[#426B50]/10 px-3 py-1.5 text-xs font-semibold text-[#426B50] hover:bg-[#426B50]/20 transition-colors"
                      >
                        <ShoppingCart className="size-3.5" />
                        <span>{t("signIn")}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => openListingModal(item)}
                        className="flex items-center gap-1.5 rounded-xl bg-[#426B50] px-3.5 py-1.5 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm transition-all"
                      >
                        <ShoppingCart className="size-3.5" />
                        <span>
                          {t("buyNow")} / {t("makeOffer")}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Bar */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="flex items-center gap-1 rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] px-3 py-1.5 text-xs text-[#203E2C] disabled:opacity-40"
            >
              <ChevronLeft className="size-4" /> Prev
            </button>
            <span className="font-mono text-xs text-[#4D6453]">
              {pagination.page} / {pagination.totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={page >= pagination.totalPages}
              className="flex items-center gap-1 rounded-xl border border-[#A9BDA4] bg-[#E3EBDD] px-3 py-1.5 text-xs text-[#203E2C] disabled:opacity-40"
            >
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* COMPACT, STEP-BY-STEP PURCHASING & DETAIL MODAL                           */}
      {/* ========================================================================= */}
      {selectedListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#203E2C]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#A9BDA4] bg-[#E3EBDD] p-6 shadow-2xl text-[#203E2C]">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-[#A9BDA4]/40 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#426B50]/10 border border-[#426B50]/20 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#426B50]">
                    {selectedListing.category}
                  </span>
                  <span className="rounded-full bg-[#89A383]/20 border border-[#89A383]/40 px-2.5 py-0.5 text-[10px] font-semibold text-[#203E2C]">
                    {selectedListing.quality_grade || "Grade A"}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-[#203E2C] mt-1">
                  {selectedListing.crop_name}
                </h3>
                <p className="text-xs text-[#4D6453] flex flex-wrap items-center gap-1.5 mt-0.5">
                  <MapPin className="size-3 text-[#426B50]" />
                  <span>
                    {selectedListing.location_locality
                      ? `${selectedListing.location_locality}, `
                      : ""}
                    {selectedListing.location_district}, {selectedListing.location_state}
                  </span>
                  <span className="rounded bg-[#B7C9AE]/40 px-1.5 py-0.2 font-mono text-[10px] text-[#203E2C]">
                    PIN: {selectedListing.location_pincode || "141001"}
                  </span>
                  <span>· Farmer: {selectedListing.farmer_code}</span>
                </p>
              </div>

              <button
                onClick={() => setSelectedListing(null)}
                aria-label="Close dialog"
                className="rounded-lg p-1 text-[#4D6453] hover:bg-[#D2DFCC] hover:text-[#203E2C]"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Content Based on User Role */}

            {/* 1. GUEST USER: Callout to sign in */}
            {isGuest && (
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl bg-[#D2DFCC]/40 border border-[#A9BDA4]/50 p-4 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-[#E3EBDD] p-2">
                      <span className="block text-[10px] text-[#4D6453] uppercase font-mono">
                        {t("askingPrice")}
                      </span>
                      <span className="text-sm font-bold text-[#426B50]">
                        ₹{selectedListing.asking_price}/{selectedListing.unit}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#E3EBDD] p-2">
                      <span className="block text-[10px] text-[#4D6453] uppercase font-mono">
                        {t("availableQty")}
                      </span>
                      <span className="text-sm font-bold text-[#203E2C]">
                        {selectedListing.available_quantity} {selectedListing.unit}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#E3EBDD] p-2">
                      <span className="block text-[10px] text-[#4D6453] uppercase font-mono">
                        {t("minOrderQty")}
                      </span>
                      <span className="text-sm font-bold text-[#203E2C]">
                        {selectedListing.min_order_quantity} {selectedListing.unit}
                      </span>
                    </div>
                  </div>

                  {selectedListing.description && (
                    <p className="text-xs text-[#4D6453] leading-relaxed">
                      {selectedListing.description}
                    </p>
                  )}
                </div>

                <div className="rounded-2xl bg-[#426B50]/10 border border-[#426B50]/20 p-5 text-center space-y-2">
                  <ShieldCheck className="size-8 text-[#426B50] mx-auto" />
                  <h4 className="font-semibold text-sm text-[#203E2C]">{t("signIn")}</h4>
                  <p className="text-xs text-[#4D6453] max-w-sm mx-auto">{t("buyerSectionDesc")}</p>
                  <div className="pt-2 flex gap-3 justify-center">
                    <Link
                      to="/auth"
                      className="rounded-xl bg-[#426B50] px-5 py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm"
                    >
                      {t("signIn")}
                    </Link>
                    <button
                      onClick={() => setSelectedListing(null)}
                      className="rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 px-4 py-2 text-xs font-medium text-[#203E2C] hover:bg-[#D2DFCC]"
                    >
                      {t("cancel")}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2. FARMER ACCOUNT: Informational view preventing 403 role violation */}
            {isFarmer && (
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl bg-[#D2DFCC]/40 border border-[#A9BDA4]/50 p-4 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-[#E3EBDD] p-2">
                      <span className="block text-[10px] text-[#4D6453] uppercase font-mono">
                        {t("askingPrice")}
                      </span>
                      <span className="text-sm font-bold text-[#426B50]">
                        ₹{selectedListing.asking_price}/{selectedListing.unit}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#E3EBDD] p-2">
                      <span className="block text-[10px] text-[#4D6453] uppercase font-mono">
                        {t("availableQty")}
                      </span>
                      <span className="text-sm font-bold text-[#203E2C]">
                        {selectedListing.available_quantity} {selectedListing.unit}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#E3EBDD] p-2">
                      <span className="block text-[10px] text-[#4D6453] uppercase font-mono">
                        {t("minOrderQty")}
                      </span>
                      <span className="text-sm font-bold text-[#203E2C]">
                        {selectedListing.min_order_quantity} {selectedListing.unit}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                    <div>
                      <span className="text-[#4D6453] block text-[10px] uppercase font-mono">
                        {t("deliveryMode")}
                      </span>
                      <span className="font-medium text-[#203E2C] capitalize">
                        {selectedListing.delivery_preference === "both"
                          ? t("both")
                          : selectedListing.delivery_preference === "delivery"
                            ? t("delivery")
                            : t("pickup")}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#4D6453] block text-[10px] uppercase font-mono">
                        {t("qualityGrade")}
                      </span>
                      <span className="font-medium text-[#203E2C]">
                        {selectedListing.quality_grade || "Grade A"}
                      </span>
                    </div>
                  </div>

                  {selectedListing.description && (
                    <div className="pt-2 border-t border-[#A9BDA4]/30">
                      <span className="text-[#4D6453] block text-[10px] uppercase font-mono mb-0.5">
                        {t("description")}
                      </span>
                      <p className="text-xs text-[#4D6453] leading-relaxed">
                        {selectedListing.description}
                      </p>
                    </div>
                  )}
                </div>

                {/* Seller Explanation Banner */}
                {user?.farmer_record_id === selectedListing.farmer_id ? (
                  <div className="rounded-2xl bg-[#426B50]/10 border border-[#426B50]/20 p-4 text-center space-y-2">
                    <CheckCircle2 className="size-6 text-[#426B50] mx-auto" />
                    <h4 className="font-semibold text-sm text-[#203E2C]">{t("myCropListings")}</h4>
                    <p className="text-xs text-[#4D6453]">{t("producerSectionDesc")}</p>
                    <Link
                      to="/my-listings"
                      className="inline-block rounded-xl bg-[#426B50] px-4 py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C]"
                    >
                      {t("myCropListings")}
                    </Link>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#B7C9AE]/40 border border-[#89A383]/40 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-[#203E2C] font-semibold text-xs">
                      <Info className="size-4 shrink-0 text-[#426B50]" />
                      <span>{t("farmerHub")}</span>
                    </div>
                    <p className="text-xs text-[#4D6453] leading-relaxed">
                      {t("producerSectionDesc")}
                    </p>
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => setSelectedListing(null)}
                        className="rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 px-4 py-1.5 text-xs font-medium text-[#203E2C] hover:bg-[#D2DFCC]"
                      >
                        {t("cancel")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3. BUYER ACCOUNT: Streamlined 3-Step Purchase Process */}
            {isBuyer && (
              <div className="mt-4 space-y-4">
                {/* Step Progress Pills */}
                {purchaseStep < 4 && (
                  <div className="flex items-center justify-between border-b border-[#A9BDA4]/40 pb-2.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`size-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                          purchaseStep >= 1
                            ? "bg-[#426B50] text-[#E3EBDD]"
                            : "bg-[#D2DFCC] text-[#4D6453]"
                        }`}
                      >
                        1
                      </span>
                      <span
                        className={`text-xs ${
                          purchaseStep === 1 ? "font-semibold text-[#203E2C]" : "text-[#4D6453]"
                        }`}
                      >
                        {t("quantity")} & {t("askingPrice")}
                      </span>
                    </div>

                    <ChevronRight className="size-3 text-[#4D6453]" />

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`size-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                          purchaseStep >= 2
                            ? "bg-[#426B50] text-[#E3EBDD]"
                            : "bg-[#D2DFCC] text-[#4D6453]"
                        }`}
                      >
                        2
                      </span>
                      <span
                        className={`text-xs ${
                          purchaseStep === 2 ? "font-semibold text-[#203E2C]" : "text-[#4D6453]"
                        }`}
                      >
                        {t("deliveryMode")}
                      </span>
                    </div>

                    <ChevronRight className="size-3 text-[#4D6453]" />

                    <div className="flex items-center gap-1.5">
                      <span
                        className={`size-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                          purchaseStep >= 3
                            ? "bg-[#426B50] text-[#E3EBDD]"
                            : "bg-[#D2DFCC] text-[#4D6453]"
                        }`}
                      >
                        3
                      </span>
                      <span
                        className={`text-xs ${
                          purchaseStep === 3 ? "font-semibold text-[#203E2C]" : "text-[#4D6453]"
                        }`}
                      >
                        {t("viewDetails")}
                      </span>
                    </div>
                  </div>
                )}

                {/* STEP 1: MODE & QUANTITY */}
                {purchaseStep === 1 && (
                  <div className="space-y-3.5">
                    {/* Mode Choice Tabs */}
                    <div>
                      <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1.5">
                        {t("requestPurchase")}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleModeChange("asking_price")}
                          className={`rounded-xl p-3 text-left border transition-all ${
                            purchaseMode === "asking_price"
                              ? "border-[#426B50] bg-[#426B50]/10 text-[#203E2C] ring-1 ring-[#426B50]"
                              : "border-[#A9BDA4] bg-[#D2DFCC]/20 text-[#4D6453] hover:bg-[#D2DFCC]/40"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-xs text-[#426B50]">
                              {t("buyAtAskingPrice")}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#4D6453]">
                            ₹{selectedListing.asking_price}/{selectedListing.unit}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleModeChange("negotiate")}
                          className={`rounded-xl p-3 text-left border transition-all ${
                            purchaseMode === "negotiate"
                              ? "border-[#426B50] bg-[#426B50]/10 text-[#203E2C] ring-1 ring-[#426B50]"
                              : "border-[#A9BDA4] bg-[#D2DFCC]/20 text-[#4D6453] hover:bg-[#D2DFCC]/40"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-xs text-[#203E2C]">
                              {t("negotiatePrice")}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#4D6453]">{t("proposeOffer")}</p>
                        </button>
                      </div>
                    </div>

                    {/* Quantity Input */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider">
                          {t("quantity")} ({selectedListing.unit}) *
                        </label>
                        <span className="font-mono text-[10px] text-[#4D6453]">
                          {t("availableQty")}: {selectedListing.available_quantity}{" "}
                          {selectedListing.unit}
                        </span>
                      </div>

                      <div className="relative">
                        <input
                          type="number"
                          required
                          min={selectedListing.min_order_quantity}
                          max={selectedListing.available_quantity}
                          step="any"
                          value={requestQty}
                          onChange={(e) => setRequestQty(e.target.value)}
                          className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:ring-1 focus:ring-[#426B50] focus:outline-none"
                        />
                        <span className="absolute right-3.5 top-2 text-xs font-mono text-[#4D6453]">
                          {selectedListing.unit}
                        </span>
                      </div>

                      {/* Quick Presets */}
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => applyQuantityPreset(0)}
                          className="rounded-lg bg-[#D2DFCC]/60 px-2 py-0.5 text-[10px] font-mono text-[#203E2C] hover:bg-[#D2DFCC]"
                        >
                          MOQ ({selectedListing.min_order_quantity})
                        </button>
                        <button
                          type="button"
                          onClick={() => applyQuantityPreset(0.5)}
                          className="rounded-lg bg-[#D2DFCC]/60 px-2 py-0.5 text-[10px] font-mono text-[#203E2C] hover:bg-[#D2DFCC]"
                        >
                          50%
                        </button>
                        <button
                          type="button"
                          onClick={() => applyQuantityPreset(1)}
                          className="rounded-lg bg-[#D2DFCC]/60 px-2 py-0.5 text-[10px] font-mono text-[#203E2C] hover:bg-[#D2DFCC]"
                        >
                          Max ({selectedListing.available_quantity})
                        </button>
                      </div>
                    </div>

                    {/* Price Input */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider">
                          {purchaseMode === "asking_price" ? t("askingPrice") : t("offeredPrice")}
                        </label>
                        {purchaseMode === "negotiate" && priceDifference !== 0 && (
                          <span
                            className={`font-mono text-[10px] font-bold ${
                              priceDifference > 0 ? "text-[#426B50]" : "text-amber-600"
                            }`}
                          >
                            {priceDifference > 0
                              ? `+₹${priceDifference} (+${priceDiffPercent}%)`
                              : `-₹${Math.abs(priceDifference)} (${priceDiffPercent}%)`}
                          </span>
                        )}
                      </div>

                      <div className="relative">
                        <input
                          type="number"
                          required
                          readOnly={purchaseMode === "asking_price"}
                          min="1"
                          step="any"
                          value={offeredPrice}
                          onChange={(e) => setOfferedPrice(e.target.value)}
                          className={`w-full rounded-xl border px-3.5 py-2 text-xs text-[#203E2C] focus:outline-none ${
                            purchaseMode === "asking_price"
                              ? "border-[#A9BDA4]/40 bg-[#D2DFCC]/40 text-[#426B50] font-bold cursor-not-allowed"
                              : "border-[#A9BDA4] bg-[#D2DFCC]/30 focus:border-[#426B50]"
                          }`}
                        />
                        <span className="absolute right-3.5 top-2 text-xs font-mono text-[#4D6453]">
                          ₹ / {selectedListing.unit}
                        </span>
                      </div>
                    </div>

                    {/* Live Calculation Card */}
                    <div className="rounded-xl bg-[#B7C9AE]/30 border border-[#89A383]/40 p-3.5 flex items-center justify-between">
                      <div>
                        <span className="block text-[10px] uppercase font-mono text-[#4D6453]">
                          {t("estimatedTotal")}
                        </span>
                        <span className="text-xs text-[#4D6453] font-mono">
                          {parsedQty} {selectedListing.unit} × ₹{parsedPrice}
                        </span>
                      </div>
                      <span className="text-xl font-bold text-[#426B50]">
                        ₹{computedTotal.toLocaleString("en-IN")}
                      </span>
                    </div>

                    {/* Step 1 Actions */}
                    <div className="flex gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedListing(null)}
                        className="w-1/3 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 py-2 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC]"
                      >
                        {t("cancel")}
                      </button>
                      <button
                        type="button"
                        onClick={handleProceedToStep2}
                        className="w-2/3 flex items-center justify-center gap-1.5 rounded-xl bg-[#426B50] py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm"
                      >
                        <span>{t("deliveryMode")}</span>
                        <ChevronRight className="size-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 2: DELIVERY & NOTES */}
                {purchaseStep === 2 && (
                  <div className="space-y-3.5">
                    {/* Delivery Mode */}
                    <div>
                      <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1.5">
                        {t("deliveryMode")}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setDeliveryMode("pickup")}
                          className={`rounded-xl p-3 text-left border ${
                            deliveryMode === "pickup"
                              ? "border-[#426B50] bg-[#426B50]/10 text-[#203E2C] ring-1 ring-[#426B50]"
                              : "border-[#A9BDA4] bg-[#D2DFCC]/20 text-[#4D6453] hover:bg-[#D2DFCC]/40"
                          }`}
                        >
                          <span className="block font-semibold text-xs text-[#426B50]">
                            {t("pickup")}
                          </span>
                          <span className="block text-[10px] text-[#4D6453] mt-0.5">
                            {selectedListing.location_district}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeliveryMode("delivery")}
                          className={`rounded-xl p-3 text-left border ${
                            deliveryMode === "delivery"
                              ? "border-[#426B50] bg-[#426B50]/10 text-[#203E2C] ring-1 ring-[#426B50]"
                              : "border-[#A9BDA4] bg-[#D2DFCC]/20 text-[#4D6453] hover:bg-[#D2DFCC]/40"
                          }`}
                        >
                          <span className="block font-semibold text-xs text-[#426B50]">
                            {t("delivery")}
                          </span>
                          <span className="block text-[10px] text-[#4D6453] mt-0.5">
                            {t("trackDeliveries")}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Delivery Address */}
                    {deliveryMode === "delivery" && (
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                          {t("location")} / {t("pincode")} *
                        </label>
                        <input
                          type="text"
                          required
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="e.g. Warehouse 3, Mandi Complex, Indore"
                          className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                        />
                      </div>
                    )}

                    {/* Notes for Farmer */}
                    <div>
                      <label className="block text-[11px] font-semibold text-[#4D6453] uppercase tracking-wider mb-1">
                        {t("description")}
                      </label>
                      <textarea
                        rows={3}
                        value={buyerNotes}
                        onChange={(e) => setBuyerNotes(e.target.value)}
                        placeholder="e.g. Need delivery by next Tuesday. Quality inspection on arrival."
                        className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                      />
                    </div>

                    {/* Step 2 Actions */}
                    <div className="flex gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setPurchaseStep(1)}
                        className="w-1/3 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 py-2 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC]"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={handleProceedToStep3}
                        className="w-2/3 flex items-center justify-center gap-1.5 rounded-xl bg-[#426B50] py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm"
                      >
                        <span>{t("viewDetails")}</span>
                        <ChevronRight className="size-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 3: REVIEW & CONFIRM */}
                {purchaseStep === 3 && (
                  <div className="space-y-3.5">
                    <div className="rounded-xl bg-[#D2DFCC]/40 border border-[#A9BDA4]/50 p-3.5 space-y-2">
                      <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#426B50]">
                        {t("orderStatus")}
                      </h4>

                      <div className="divide-y divide-[#A9BDA4]/30 text-xs">
                        <div className="flex justify-between py-1.5">
                          <span className="text-[#4D6453]">{t("cropName")}:</span>
                          <span className="font-semibold text-[#203E2C]">
                            {selectedListing.crop_name} (
                            {selectedListing.quality_grade || "Grade A"})
                          </span>
                        </div>
                        <div className="flex justify-between py-1.5">
                          <span className="text-[#4D6453]">{t("quantity")}:</span>
                          <span className="font-semibold text-[#203E2C]">
                            {parsedQty} {selectedListing.unit}
                          </span>
                        </div>
                        <div className="flex justify-between py-1.5">
                          <span className="text-[#4D6453]">
                            {purchaseMode === "asking_price" ? t("askingPrice") : t("offeredPrice")}
                            :
                          </span>
                          <span className="font-semibold text-[#426B50]">
                            ₹{parsedPrice} / {selectedListing.unit}
                          </span>
                        </div>
                        <div className="flex justify-between py-1.5">
                          <span className="text-[#4D6453]">{t("deliveryMode")}:</span>
                          <span className="font-semibold text-[#203E2C] capitalize">
                            {deliveryMode === "pickup" ? t("pickup") : t("delivery")}
                          </span>
                        </div>
                        {deliveryMode === "delivery" && deliveryAddress && (
                          <div className="flex justify-between py-1.5">
                            <span className="text-[#4D6453]">{t("location")}:</span>
                            <span className="font-medium text-[#203E2C] text-right max-w-[200px] truncate">
                              {deliveryAddress}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between py-2 text-sm font-bold border-t border-[#A9BDA4]/40">
                          <span className="text-[#203E2C]">{t("estimatedTotal")}:</span>
                          <span className="text-[#426B50] text-base">
                            ₹{computedTotal.toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-[#4D6453] leading-relaxed">
                      {t("buyerSectionDesc")}
                    </p>

                    {/* Step 3 Actions */}
                    <div className="flex gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setPurchaseStep(2)}
                        disabled={submitting}
                        className="w-1/3 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 py-2 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC] disabled:opacity-50"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendPurchaseRequest()}
                        disabled={submitting}
                        className="w-2/3 flex items-center justify-center gap-2 rounded-xl bg-[#426B50] py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm disabled:opacity-50"
                      >
                        <Send className="size-3.5" />
                        <span>{submitting ? "..." : t("submitOffer")}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 4: SUCCESS CONFIRMATION */}
                {purchaseStep === 4 && (
                  <div className="py-4 text-center space-y-3">
                    <div className="size-14 rounded-full bg-[#426B50]/20 border border-[#426B50]/30 flex items-center justify-center mx-auto text-[#426B50]">
                      <CheckCircle2 className="size-7" />
                    </div>

                    <div className="space-y-1">
                      <h4 className="text-xl font-bold text-[#203E2C]">{t("submitOffer")}</h4>
                      <p className="text-xs text-[#4D6453] max-w-sm mx-auto">
                        {parsedQty} {selectedListing.unit} {selectedListing.crop_name}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#D2DFCC]/40 border border-[#A9BDA4]/40 p-3.5 text-xs text-left space-y-1 max-w-md mx-auto">
                      <div className="flex justify-between">
                        <span className="text-[#4D6453]">{t("estimatedTotal")}:</span>
                        <span className="font-bold text-[#426B50]">
                          ₹{computedTotal.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#4D6453]">{t("status")}:</span>
                        <span className="text-amber-700 font-medium">{t("inQueue")}</span>
                      </div>
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
                      <Link
                        to="/requests"
                        className="flex items-center justify-center gap-1.5 rounded-xl bg-[#426B50] px-4 py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm"
                      >
                        <ShoppingCart className="size-3.5" />
                        <span>{t("myPurchaseRequests")}</span>
                      </Link>

                      <Link
                        to="/messages"
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 px-4 py-2 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC]"
                      >
                        <MessageSquare className="size-3.5 text-[#426B50]" />
                        <span>{t("messages")}</span>
                      </Link>

                      <button
                        onClick={() => setSelectedListing(null)}
                        className="rounded-xl border border-[#A9BDA4] px-4 py-2 text-xs font-medium text-[#4D6453] hover:text-[#203E2C] hover:bg-[#D2DFCC]"
                      >
                        {t("browseMarket")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
