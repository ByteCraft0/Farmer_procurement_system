# AGRONEX — Responsive Layout & Viewport Verification Report

**Document ID:** AGRONEX-RESP-VERIF-7-3  
**Date:** 2026-11-28  
**Tested Viewports:** Mobile (360px - 414px), Tablet (768px - 1024px), Desktop (1280px - 1920px)  
**Layout Model:** Fluid Grid, Modular Navigation Drawer, Responsive Botanical Tables  

---

## 1. Responsive Viewport Matrix

| Viewport | Device Class | Navigation Model | Grid Behavior | Key Remediation Verified |
| :--- | :--- | :--- | :--- | :--- |
| **360px × 640px** | Compact Mobile (Android) | Deep Forest slide-out mobile drawer with hamburger toggle. | Single-column cards; horizontal scroll for queue table. | Zero horizontal page blowout. Live Token Desk table scrolls smoothly without breaking card boundary. |
| **390px × 844px** | Standard Mobile (iPhone) | Slide-out mobile drawer with backdrop blur. | Single-column layout; stacked action buttons. | 3-step purchase modal adjusts height with internal scroll (`max-h-[90vh]`). |
| **768px × 1024px** | Tablet Portrait (iPad) | Collapsed sidebar (72px) with icon glyphs and tooltips. | 2-column card grid (`md:grid-cols-2`). | Top header ribbon neatly separates breadcrumbs and language selector without wrapping collision. |
| **1024px × 768px** | Tablet Landscape | Collapsed sidebar (72px) or expanded (256px). | 2-3 column card grid (`lg:grid-cols-3`). | Requests page renders list and negotiation detail pane side-by-side. |
| **1280px × 800px** | Standard Laptop | Full 256px expanded Deep Forest sidebar with toggle. | 3-column card grid; split-screen auth with farm sunset SVG. | Clean visual hierarchy; sidebar can be toggled to 72px icon mode at user preference. |
| **1920px × 1080px** | High-DPI Desktop | Full 256px expanded sidebar; centered max-w-7xl content. | 3-4 column grid; spacious botanical spacing. | Vector SVGs scale with pixel-perfect fidelity; zero blurriness. |

---

## 2. Component-Specific Responsive Behavior

### 2.1 Live Token Desk Table (`src/routes/index.tsx`)
- Encapsulated in `<div className="overflow-x-auto">` with fixed column minimum widths:
  - Centre Name: `min-w-[140px]` with `truncate` constraint.
  - District: `min-w-[100px]` with `truncate` constraint.
  - Waiting Farmers: `min-w-[80px]` centered.
  - Serving Token: `min-w-[90px]` centered, bold green typography.
  - Status: `min-w-[80px]` right-aligned badge.
- Completely prevents long mandi names from overlapping the serving token counter on mobile and tablet screens.

### 2.2 Split-Screen Authentication (`src/routes/auth.tsx`)
- On screens `< 1024px` (`lg` breakpoint): The visual illustration column is cleanly hidden (`hidden lg:flex`), allowing the login/registration form to take full width and maintain optimal touch target sizes.
- On screens `≥ 1024px`: Renders a 5/12 split featuring the authentic `public/images/auth/farm-sunset.svg` artwork alongside the Botanical Green authentication card.

### 2.3 Floating Gemini AI Assistant (`src/components/AIAssistant.tsx`)
- On mobile: Drawer width is `94vw` anchored at `bottom-24 right-4`, preventing screen clipping.
- On desktop: Width is pinned to `400px` at `bottom-24 right-6`.
- Height transitions smoothly from `540px` (expanded) to `60px` (minimized) without jarring layout shifts.
