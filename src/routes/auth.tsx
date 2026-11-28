import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, EyeOff, ShieldCheck, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/AppShell";
import { useSession, loginUser, registerUser, type AppRole } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign In & Registration — AGRONEX" },
      {
        name: "description",
        content:
          "Sign in or register as a farmer, individual buyer, enterprise buyer, or government official.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user } = useSession();
  const { language, t } = useLanguage();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [role, setRole] = useState<AppRole>("farmer");

  // Common credentials
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");

  // Farmer fields
  const [village, setVillage] = useState("");
  const [farmerAddress, setFarmerAddress] = useState("");

  // Individual Buyer fields
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");

  // Enterprise Buyer fields
  const [companyName, setCompanyName] = useState("");
  const [businessType, setBusinessType] = useState<string>("processing");
  const [gstNumber, setGstNumber] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  // If already logged in, redirect to the appropriate dashboard
  useEffect(() => {
    if (user) {
      if (user.role === "staff" || user.role === "admin") {
        navigate({ to: "/staff" });
      } else if (user.role === "enterprise_buyer") {
        navigate({ to: "/enterprise" });
      } else if (user.role === "individual_buyer") {
        navigate({ to: "/marketplace" });
      } else {
        navigate({ to: "/farmer" });
      }
    }
  }, [user, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);

    try {
      if (mode === "signup") {
        if (!fullName.trim() || !phone.trim() || !password.trim()) {
          toast.error("Please fill in your name, phone, and password.");
          setBusy(false);
          return;
        }

        if (role === "enterprise_buyer" && !companyName.trim()) {
          toast.error("Company / Organization name is required for enterprise registration.");
          setBusy(false);
          return;
        }

        const payload = {
          name: fullName.trim(),
          phone: phone.trim(),
          password,
          role,
          preferred_language: language,
          email: email.trim() || undefined,
          village: village.trim() || undefined,
          address: farmerAddress.trim() || undefined,
          delivery_address: deliveryAddress.trim() || undefined,
          city: city.trim() || undefined,
          state: state.trim() || undefined,
          pincode: pincode.trim() || undefined,
          company_name: companyName.trim() || undefined,
          business_type: businessType,
          gst_number: gstNumber.trim() || undefined,
          contact_person: contactPerson.trim() || undefined,
          contact_email: contactEmail.trim() || undefined,
          contact_phone: contactPhone.trim() || undefined,
          business_address: businessAddress.trim() || undefined,
        };

        const res = await registerUser(payload);
        toast.success("Account created successfully!");

        if (role === "staff") {
          navigate({ to: "/staff" });
        } else if (role === "enterprise_buyer") {
          navigate({ to: "/enterprise" });
        } else if (role === "individual_buyer") {
          navigate({ to: "/marketplace" });
        } else {
          navigate({ to: "/farmer" });
        }
      } else {
        // Sign In
        const data = await loginUser(phone, password);
        toast.success(`Welcome back, ${data.user.name}`);

        if (data.user.role === "staff" || data.user.role === "admin") {
          navigate({ to: "/staff" });
        } else if (data.user.role === "enterprise_buyer") {
          navigate({ to: "/enterprise" });
        } else if (data.user.role === "individual_buyer") {
          navigate({ to: "/marketplace" });
        } else {
          navigate({ to: "/farmer" });
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  const roleConfigs: Array<{ id: AppRole; key: string; icon: string }> = [
    { id: "farmer", key: "farmer", icon: "🌾" },
    { id: "individual_buyer", key: "individualBuyer", icon: "🛒" },
    { id: "enterprise_buyer", key: "enterpriseBuyer", icon: "🏢" },
    { id: "staff", key: "staff", icon: "🏛️" },
  ];

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl rounded-3xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/95 overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12 min-h-[580px]">
        {/* Left Side: Agricultural Landscape Visual */}
        <div className="relative hidden lg:flex lg:col-span-5 bg-[#203E2C] text-[#E3EBDD] flex-col justify-between p-8 overflow-hidden">
          <img
            src="/images/auth/farm-sunset.svg"
            alt="Agricultural Sunset"
            className="absolute inset-0 h-full w-full object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#203E2C] via-[#203E2C]/50 to-transparent" />

          {/* Top Logo */}
          <div className="relative z-10 space-y-1">
            <span className="inline-block rounded-full bg-[#E3EBDD]/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider backdrop-blur-xs">
              AGRONEX Hybrid
            </span>
            <h2 className="text-2xl font-black tracking-tight text-[#E3EBDD]">{t("appName")}</h2>
          </div>

          {/* Bottom Callout */}
          <div className="relative z-10 space-y-3">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-[#E3EBDD]">{t("tagline")}</h3>
              <p className="text-xs text-[#D2DFCC]/90 leading-relaxed">
                Direct mandi procurement, transparent buyer counteroffers, and Gemini AI voice
                translation for Indian agriculture.
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#D2DFCC] pt-2 border-t border-[#A9BDA4]/30">
              <ShieldCheck className="size-4 text-[#89A383]" />
              <span>Verified Identity & Encrypted MSP Records</span>
            </div>
          </div>
        </div>

        {/* Right Side: Authentication Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          {/* Toggle between Sign In & Sign Up */}
          <div className="flex rounded-xl bg-[#D2DFCC]/50 p-1 border border-[#A9BDA4]/60 mb-6">
            <button
              type="button"
              onClick={() => setMode("signin")}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold uppercase tracking-wider transition-all ${
                mode === "signin"
                  ? "bg-[#426B50] text-[#E3EBDD] shadow-sm"
                  : "text-[#4D6453] hover:text-[#203E2C]"
              }`}
            >
              {t("signIn")}
            </button>
            <button
              type="button"
              onClick={() => setMode("signup")}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold uppercase tracking-wider transition-all ${
                mode === "signup"
                  ? "bg-[#426B50] text-[#E3EBDD] shadow-sm"
                  : "text-[#4D6453] hover:text-[#203E2C]"
              }`}
            >
              Register
            </button>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#426B50]">
              {mode === "signup" ? "Join AGRONEX" : "Welcome Back"}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#203E2C]">
              {mode === "signup" ? "Create Your Account" : t("signIn")}
            </h1>
            <p className="text-xs text-[#4D6453]">
              {mode === "signup"
                ? t("tagline")
                : "Enter your registered 10-digit mobile number and password."}
            </p>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {/* Role Picker (Signup Mode) */}
            {mode === "signup" && (
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4D6453]">
                  Select Role:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {roleConfigs.map((cfg) => (
                    <button
                      key={cfg.id}
                      type="button"
                      onClick={() => setRole(cfg.id)}
                      className={`flex items-center gap-2 rounded-xl p-2.5 border text-left transition-all ${
                        role === cfg.id
                          ? "border-[#426B50] bg-[#426B50]/10 text-[#203E2C] ring-1 ring-[#426B50]"
                          : "border-[#A9BDA4]/60 bg-[#D2DFCC]/30 text-[#4D6453] hover:bg-[#D2DFCC]/60"
                      }`}
                    >
                      <span className="text-lg">{cfg.icon}</span>
                      <span className="font-semibold text-xs text-[#203E2C]">{t(cfg.key)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Full Name (Signup only) */}
            {mode === "signup" && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4D6453] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Ramesh Kumar / Rajesh Sharma"
                  className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] placeholder:text-[#4D6453]/60 focus:border-[#426B50] focus:outline-none"
                />
              </div>
            )}

            {/* Phone Number */}
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4D6453] mb-1">
                Mobile Number (10 Digits) *
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                placeholder="e.g. 9876543210"
                className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs font-mono text-[#203E2C] placeholder:text-[#4D6453]/60 focus:border-[#426B50] focus:outline-none"
              />
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#4D6453]">
                  Password *
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="flex items-center gap-1 text-[11px] text-[#426B50] hover:underline"
                >
                  {showPassword ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                  <span>{showPassword ? "Hide" : "Show"}</span>
                </button>
              </div>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
              />
            </div>

            {/* ROLE SPECIFIC FIELDS IN SIGNUP MODE */}
            {mode === "signup" && role === "farmer" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4D6453] mb-1">
                    {t("locality")}
                  </label>
                  <input
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder="e.g. Rampur, Sehore"
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3 py-1.5 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4D6453] mb-1">
                    {t("district")}
                  </label>
                  <input
                    type="text"
                    value={farmerAddress}
                    onChange={(e) => setFarmerAddress(e.target.value)}
                    placeholder="e.g. Sehore, MP"
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3 py-1.5 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode === "signup" && role === "individual_buyer" && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4D6453] mb-1">
                    {t("location")}
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Indore"
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3 py-1.5 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4D6453] mb-1">
                    {t("pincode")}
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))}
                    placeholder="e.g. 452001"
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3 py-1.5 text-xs font-mono text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode === "signup" && role === "enterprise_buyer" && (
              <div className="space-y-2.5 pt-1">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#4D6453] mb-1">
                    Organization / Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Golden Grains Processing Ltd"
                    className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3 py-1.5 text-xs text-[#203E2C] focus:border-[#426B50] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Submit Action */}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-[#426B50] py-2.5 text-center font-semibold text-xs text-[#E3EBDD] shadow-sm hover:bg-[#203E2C] transition-all disabled:opacity-50 mt-2"
            >
              {busy
                ? "..."
                : mode === "signup"
                  ? `Register as ${t(roleConfigs.find((c) => c.id === role)?.key || "farmer")}`
                  : t("signIn")}
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
