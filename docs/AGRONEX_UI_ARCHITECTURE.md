# AGRONEX — Frontend UI Architecture & Navigation Specification

**Document Version:** 2.0.0  
**Phase:** 7.3 Visual Transformation & Modular Navigation  
**Core Layout:** Collapsible Deep Forest Navigation Shell (`src/components/AppShell.tsx`)  

---

## 1. Architectural Overview

The AGRONEX user interface is built on TanStack Router and TanStack Query with React 19 and Tailwind CSS. The interface adopts a modular **Shell & Drawer** layout model replacing the previously crowded horizontal navigation bar.

```mermaid
graph TD
    Root["AppShell Layout"] --> Sidebar["Collapsible Deep Forest Sidebar<br/>(#203E2C, 256px / 72px)"]
    Root --> TopBar["Compact Header Ribbon<br/>(Breadcrumbs, Language, Alerts, Profile)"]
    Root --> MobileDrawer["Mobile Drawer<br/>(Slide-out < 1024px)"]
    Root --> MainContent["Page Canvas (#D2DFCC)"]
    Root --> FloatingAI["Floating Gemini Assistant<br/>(Voice STT & TTS Drawer)"]
    
    Sidebar --> NavFarmer["Farmer Workspace Nav"]
    Sidebar --> NavBuyer["Buyer Workspace Nav"]
    Sidebar --> NavEnterprise["Enterprise Sourcing Nav"]
    Sidebar --> NavStaff["Government Staff Desk Nav"]
```

---

## 2. Navigation Shell Anatomy (`src/components/AppShell.tsx`)

### 2.1 Collapsible Left Sidebar
- **Expanded State (Default on Desktop):**
  - Width: `256px` (`w-64`)
  - Deep Forest Surface: `#203E2C` with subtle right border `#A9BDA4`/30
  - Renders AGRONEX brand insignia, full title, role-based nav links with labels, and sidebar collapse toggle.
- **Collapsed State (Icon-Only Mode):**
  - Width: `72px` (`w-[72px]`)
  - Centered icons with SVG glyphs and hovering tooltips.
  - State persisted across sessions in `localStorage` under `agronex_sidebar_collapsed`.
- **Role-Aware Dynamic Navigation Groups:**
  1. **Farmer:**
     - Overview (`/farmer`)
     - My Listings (`/my-listings`)
     - Marketplace (`/marketplace`)
     - Live Queue Desk (`/queue`)
     - Trade Requests (`/requests`)
     - My Orders (`/orders`)
     - Multilingual Messages (`/messages`)
  2. **Enterprise Buyer:**
     - Sourcing Hub (`/enterprise`)
     - Marketplace (`/marketplace`)
     - Negotiations (`/requests`)
     - Purchase Orders (`/orders`)
     - Direct Messages (`/messages`)
  3. **Individual Buyer:**
     - Produce Marketplace (`/marketplace`)
     - Negotiations & Counteroffers (`/requests`)
     - My Orders & Tracking (`/orders`)
     - Messages (`/messages`)
  4. **Government Staff / Official:**
     - Staff Counter Desk (`/staff`)
     - Live Mandi Queue (`/queue`)
     - Messages (`/messages`)
  5. **Unauthenticated Guest:**
     - Home (`/`)
     - Browse Marketplace (`/marketplace`)
     - Live Queue (`/queue`)
     - Sign In / Register (`/auth`)

### 2.2 Top Header Ribbon
- **Breadcrumb Navigator:** Reflects active route hierarchy (e.g., `Home / Farmer Dashboard / My Crop Listings`).
- **Universal Indian Language Switcher:**
  - Dropdown containing all 11 Indian national languages (`English`, `हिंदी`, `ਪੰਜਾਬੀ`, `मराठी`, `বাংলা`, `ગુજરાતી`, `தமிழ்`, `తెలుగు`, `ಕನ್ನಡ`, `മലയാളം`, `اردو`).
  - Automatically triggers reactive context update via `useLanguage().setLanguage(...)`.
- **Notification Popover:** Displays dynamic unread counter badge with popover panel for instant alerts.
- **Profile Badge & Sign Out:** Displays authenticated user name, phone number, and one-click session sign-out.

---

## 3. Route Component Hierarchy

| Route Path | File Location | Primary Purpose | Responsive Design Patterns |
| :--- | :--- | :--- | :--- |
| `/` | `src/routes/index.tsx` | Public Landing, Hero, Mandi Queue Monitor, Marketplace Preview | Compact table, hero banner with SVG landscape overlay, grid cards. |
| `/farmer` | `src/routes/farmer.tsx` | Farmer Hub, slot booking, dynamic metrics, queue status | 4-metric statistics grid, compact slot booking form, notifications. |
| `/my-listings` | `src/routes/my-listings.tsx` | Farmer harvest catalog, stock management, publishing modal | 3-column crop cards, category representative imagery, PIN validator. |
| `/marketplace` | `src/routes/marketplace.tsx` | Direct trade catalog, 3-step buyer purchasing & negotiation dialog | 12-column filter panel, unit switcher, role-gated purchase modal. |
| `/queue` | `src/routes/queue.tsx` | Dedicated 3-day cycle procurement counter & multi-district monitor | Multi-centre cards, serving token counter box, next reset countdown. |
| `/requests` | `src/routes/requests.tsx` | Buyer-farmer negotiations, counteroffer submission, AI summary | Split-pane list & detail view, timeline stepper, counteroffer modal. |
| `/orders` | `src/routes/orders.tsx` | Order dispatch, delivery status advancement, receipt generator | Filterable list, status stepper, receipt TXT exporter. |
| `/enterprise` | `src/routes/enterprise.tsx` | Institutional bulk sourcing, demand publishing, CSV export | Spend metrics, open demand cards, farmer quotation modal. |
| `/auth` | `src/routes/auth.tsx` | Multi-role registration & login with agricultural split screen | Desktop split-screen with farm sunset artwork, role selector pills. |
| `/staff` | `src/routes/staff.tsx` | Government mandi counter desk, next token caller, status flow | Counter metrics, dual waiting/counter columns, advance button. |
| `/messages` | `src/routes/messages.tsx` | Multilingual buyer-farmer direct chat with real-time translation | Dual-pane conversation list and chat window, voice mic, audio TTS. |
