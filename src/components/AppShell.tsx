import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useState, useEffect, type ReactNode } from "react";
import {
  Globe,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Store,
  Calendar,
  FileText,
  MessageCircle,
  Truck,
  Building2,
  Shield,
  Layers,
  Home,
  Bell,
  Sparkles,
  ChevronDown,
} from "lucide-react";
import { useSession, logoutUser } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { AIAssistant } from "./AIAssistant";
import { NotificationPopover } from "./NotificationPopover";
import type { SupportedLanguage } from "@/lib/i18n";

export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const { language, setLanguage, languages, t } = useLanguage();
  const routerState = useRouterState();
  const currentPath = routerState.location.pathname;

  // Persist sidebar collapsed state
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("agronex_sidebar_collapsed");
    if (saved !== null) {
      setCollapsed(saved === "true");
    }
  }, []);

  function toggleSidebar() {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("agronex_sidebar_collapsed", String(next));
      return next;
    });
  }

  function handleLogout() {
    logoutUser();
  }

  const role = user?.role;
  const isFarmer = role === "farmer";
  const isEnterprise = role === "enterprise_buyer";
  const isIndividualBuyer = role === "individual_buyer";
  const isStaff = role === "staff" || role === "admin";

  const currentLangObj = languages.find((l) => l.code === language) ??
    languages[0] ?? { code: "en", name: "English", nativeName: "English" };

  // Role-aware navigation definitions
  const navItems = (() => {
    if (!user) {
      return [
        { label: t("home") || "Home", path: "/", icon: Home },
        { label: t("marketplace") || "Marketplace", path: "/marketplace", icon: Store },
        { label: t("govProcurement") || "Govt Queue", path: "/queue", icon: Calendar },
        { label: t("enterprise") || "Enterprise Sourcing", path: "/enterprise", icon: Building2 },
      ];
    }

    if (isFarmer) {
      return [
        { label: t("farmerHub") || "Farmer Hub", path: "/farmer", icon: Layers },
        { label: t("myListings") || "My Crop Listings", path: "/my-listings", icon: Store },
        { label: t("requests") || "Trade Requests", path: "/requests", icon: FileText },
        { label: t("orders") || "My Orders", path: "/orders", icon: Truck },
        { label: t("govProcurement") || "Govt Queue", path: "/queue", icon: Calendar },
        { label: t("marketplace") || "Marketplace", path: "/marketplace", icon: Store },
        { label: t("messages") || "Messages", path: "/messages", icon: MessageCircle },
        { label: t("notifications") || "Notifications", path: "/notifications", icon: Bell },
      ];
    }

    if (isEnterprise) {
      return [
        { label: t("enterprise") || "Enterprise Hub", path: "/enterprise", icon: Building2 },
        { label: t("marketplace") || "Marketplace", path: "/marketplace", icon: Store },
        { label: t("requests") || "Quotations & Bids", path: "/requests", icon: FileText },
        { label: t("orders") || "Bulk Orders", path: "/orders", icon: Truck },
        { label: t("messages") || "Messages", path: "/messages", icon: MessageCircle },
        { label: t("notifications") || "Notifications", path: "/notifications", icon: Bell },
      ];
    }

    if (isIndividualBuyer) {
      return [
        { label: t("marketplace") || "Marketplace", path: "/marketplace", icon: Store },
        { label: t("requests") || "My Purchase Offers", path: "/requests", icon: FileText },
        { label: t("orders") || "My Orders", path: "/orders", icon: Truck },
        { label: t("messages") || "Messages", path: "/messages", icon: MessageCircle },
        { label: t("notifications") || "Notifications", path: "/notifications", icon: Bell },
      ];
    }

    if (isStaff) {
      return [
        { label: t("staffDesk") || "Staff Queue Desk", path: "/staff", icon: Shield },
        { label: t("govProcurement") || "Live Queue Monitor", path: "/queue", icon: Calendar },
        { label: t("farmerHub") || "Government Mandi Hub", path: "/farmer", icon: Layers },
        { label: t("notifications") || "Notifications", path: "/notifications", icon: Bell },
      ];
    }

    return [
      { label: t("home") || "Home", path: "/", icon: Home },
      { label: t("marketplace") || "Marketplace", path: "/marketplace", icon: Store },
    ];
  })();

  // Page title inference based on current route
  const getPageTitle = () => {
    if (currentPath === "/") return t("home") || "Home";
    if (currentPath === "/marketplace") return t("marketplace") || "Produce Marketplace";
    if (currentPath === "/farmer") return t("farmerHub") || "Farmer Hub & Queue";
    if (currentPath === "/my-listings") return t("myListings") || "My Crop Listings";
    if (currentPath === "/requests") return t("requests") || "Trade Requests & Offers";
    if (currentPath === "/orders") return t("orders") || "Orders & Tracking";
    if (currentPath === "/enterprise") return t("enterprise") || "Enterprise Sourcing";
    if (currentPath === "/queue") return t("govProcurement") || "Procurement Queue";
    if (currentPath === "/messages") return t("messages") || "Messages";
    if (currentPath === "/notifications") return t("notifications") || "Notifications";
    if (currentPath === "/staff") return t("staffDesk") || "Staff Desk";
    if (currentPath === "/auth") return t("signIn") || "Sign In";
    return "AGRONEX";
  };

  return (
    <div className="min-h-screen bg-[#D2DFCC] text-[#203E2C] antialiased flex flex-col md:flex-row">
      {/* ==============================================================
          DESKTOP SIDEBAR (Deep Forest Green #203E2C)
          ============================================================== */}
      <aside
        className={`hidden md:flex flex-col justify-between shrink-0 bg-[#203E2C] text-[#E3EBDD] border-r border-[#2A4E39] transition-all duration-200 z-30 sticky top-0 h-screen ${
          collapsed ? "w-18" : "w-64"
        }`}
      >
        <div className="flex flex-col h-full overflow-y-auto overflow-x-hidden">
          {/* Logo Header */}
          <div className="h-16 flex items-center justify-between px-4 border-b border-[#2A4E39]">
            <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#426B50] text-base font-bold text-white shadow-sm">
                🌾
              </span>
              {!collapsed && (
                <div className="truncate">
                  <span className="block font-semibold text-base tracking-wide text-white">
                    AGRONEX
                  </span>
                  <span className="block text-[10px] text-[#89A383] truncate">
                    Botanical Agriculture
                  </span>
                </div>
              )}
            </Link>

            <button
              onClick={toggleSidebar}
              className="p-1 rounded-lg text-[#89A383] hover:text-white hover:bg-[#2A4E39] transition-colors"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
            </button>
          </div>

          {/* User Role Tag */}
          {user && !collapsed && (
            <div className="px-4 py-3 mx-3 my-2 rounded-xl bg-[#2A4E39]/50 border border-[#2A4E39] text-xs">
              <p className="text-[#89A383] text-[10px] uppercase font-mono tracking-wider">
                {t(role ?? "") || role}
              </p>
              <p className="font-semibold text-white truncate">{user.name || user.phone}</p>
            </div>
          )}

          {/* Navigation Links */}
          <nav className="flex-1 px-2.5 py-3 space-y-1" aria-label="Sidebar Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.path === "/" ? currentPath === "/" : currentPath.startsWith(item.path);

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all group ${
                    isActive
                      ? "bg-[#426B50] text-white shadow-sm font-semibold"
                      : "text-[#B7C9AE] hover:bg-[#2A4E39] hover:text-white"
                  }`}
                >
                  <Icon
                    className={`size-4.5 shrink-0 transition-transform group-hover:scale-105 ${
                      isActive ? "text-white" : "text-[#89A383] group-hover:text-white"
                    }`}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>

          {/* Sidebar Footer / Sign out */}
          <div className="p-3 border-t border-[#2A4E39]">
            {user ? (
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-[#B7C9AE] hover:text-red-300 hover:bg-red-900/20 transition-colors"
                title={collapsed ? t("signOut") || "Sign Out" : undefined}
              >
                <LogOut className="size-4 shrink-0" />
                {!collapsed && <span>{t("signOut") || "Sign Out"}</span>}
              </button>
            ) : (
              <Link
                to="/auth"
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#426B50] text-white text-xs font-semibold hover:bg-[#426B50]/90 transition-colors"
              >
                {!collapsed ? (
                  <span>{t("signIn") || "Sign In"}</span>
                ) : (
                  <span className="text-[10px]">IN</span>
                )}
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* ==============================================================
          MAIN CONTENT AREA (Top Header + Main Scrollable Body)
          ============================================================== */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Compact Top Header */}
        <header className="h-16 bg-[#E3EBDD]/90 backdrop-blur-md border-b border-[#A9BDA4] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20 shadow-xs">
          {/* Left: Mobile Drawer Trigger & Page Breadcrumb */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg text-[#203E2C] hover:bg-[#B7C9AE] transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="size-5" />
            </button>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#4D6453] hidden sm:inline">AGRONEX</span>
              <span className="text-xs text-[#89A383] hidden sm:inline">/</span>
              <h1 className="text-sm sm:text-base font-semibold text-[#203E2C] truncate">
                {getPageTitle()}
              </h1>
            </div>
          </div>

          {/* Right: Notification Bell, Language Selector & Profile */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notification Bell Popover */}
            <NotificationPopover />

            {/* Language Selector Dropdown */}
            <div className="relative">
              <button
                onClick={() => setLangMenuOpen((prev) => !prev)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#A9BDA4] bg-[#E3EBDD] text-xs font-medium text-[#203E2C] hover:bg-[#B7C9AE] transition-colors"
                aria-label="Select application language"
              >
                <Globe className="size-3.5 text-[#426B50]" />
                <span className="hidden sm:inline">{currentLangObj.nativeName}</span>
                <span className="sm:hidden font-mono text-[10px]">
                  {currentLangObj.code.toUpperCase()}
                </span>
                <ChevronDown className="size-3 text-[#4D6453]" />
              </button>

              {langMenuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setLangMenuOpen(false)} />
                  <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-[#E3EBDD] border border-[#A9BDA4] shadow-xl py-1 z-40 max-h-72 overflow-y-auto">
                    <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[#4D6453] border-b border-[#A9BDA4]">
                      Choose Language
                    </div>
                    {languages.map((l) => (
                      <button
                        key={l.code}
                        onClick={() => {
                          setLanguage(l.code as SupportedLanguage);
                          setLangMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left transition-colors ${
                          language === l.code
                            ? "bg-[#426B50] text-white font-semibold"
                            : "text-[#203E2C] hover:bg-[#B7C9AE]"
                        }`}
                      >
                        <span>{l.nativeName}</span>
                        <span className="text-[10px] opacity-75">{l.name}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* User Profile / Sign In */}
            {user ? (
              <div className="flex items-center gap-2 pl-1">
                <div className="size-8 rounded-full bg-[#426B50] text-white flex items-center justify-center font-semibold text-xs shadow-xs">
                  {user.name?.charAt(0) || user.phone?.charAt(0) || "U"}
                </div>
              </div>
            ) : (
              <Link
                to="/auth"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#426B50] text-white text-xs font-semibold hover:bg-[#426B50]/90 transition-colors shadow-xs"
              >
                <span>{t("signIn") || "Sign In"}</span>
              </Link>
            )}
          </div>
        </header>

        {/* Page Main Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">{children}</main>
      </div>

      {/* ==============================================================
          MOBILE NAVIGATION DRAWER
          ============================================================== */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Drawer Content */}
          <div className="relative w-72 max-w-[80vw] bg-[#203E2C] text-[#E3EBDD] h-full flex flex-col justify-between shadow-2xl z-10 p-4">
            <div>
              {/* Drawer Header */}
              <div className="flex items-center justify-between pb-4 border-b border-[#2A4E39]">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2"
                >
                  <span className="grid size-8 place-items-center rounded-lg bg-[#426B50] text-sm text-white">
                    🌾
                  </span>
                  <span className="font-semibold text-white tracking-wide">AGRONEX</span>
                </Link>

                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 rounded-lg text-[#89A383] hover:text-white hover:bg-[#2A4E39]"
                  aria-label="Close menu"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* User Tag */}
              {user && (
                <div className="mt-3 px-3 py-2 rounded-lg bg-[#2A4E39]/60 border border-[#2A4E39] text-xs">
                  <p className="text-[#89A383] text-[10px] uppercase font-mono">
                    {t(role ?? "") || role}
                  </p>
                  <p className="font-semibold text-white truncate">{user.name || user.phone}</p>
                </div>
              )}

              {/* Nav Items */}
              <nav className="mt-4 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.path === "/" ? currentPath === "/" : currentPath.startsWith(item.path);

                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-[#426B50] text-white font-semibold"
                          : "text-[#B7C9AE] hover:bg-[#2A4E39] hover:text-white"
                      }`}
                    >
                      <Icon className="size-4.5" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Mobile Drawer Footer */}
            <div className="pt-4 border-t border-[#2A4E39]">
              {user ? (
                <button
                  onClick={() => {
                    handleLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-red-300 hover:bg-red-900/20 transition-colors"
                >
                  <LogOut className="size-4" />
                  <span>{t("signOut") || "Sign Out"}</span>
                </button>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center py-2.5 rounded-xl bg-[#426B50] text-white text-sm font-semibold hover:bg-[#426B50]/90 transition-colors"
                >
                  {t("signIn") || "Sign In"}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Gemini AI Assistant */}
      <AIAssistant />
    </div>
  );
}
