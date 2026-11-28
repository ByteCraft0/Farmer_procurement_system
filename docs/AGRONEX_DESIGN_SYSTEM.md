# AGRONEX Design System Specification

## 1. Design Philosophy

The AGRONEX design language, codenamed **"Forest Earth & Harvest Gold"**, reflects the foundational values of modern Indian agriculture: sustainability, resilience, transparency, and grounded technology.

It purposefully departs from two industry extremes:

1. Conventional, text-dense government portals with confusing navigation and poor mobile ergonomics.
2. Ultra-minimalist or hyper-glassmorphic generic startup templates that lack domain identity, fail accessibility standards, and overwhelm low-bandwidth connections.

Instead, AGRONEX employs high-contrast natural tones, crisp typography, and purposeful spatial hierarchy.

---

## 2. Design Tokens

### 2.1 Color Palette

All color tokens are calibrated using modern OKLCH color spaces for perceptual uniformity, high dynamic range rendering, and consistent contrast across light and dark viewports.

| Token Name      | OKLCH Value                | Hex Equivalent (Approx) | Semantic Purpose                                                  |
| :-------------- | :------------------------- | :---------------------- | :---------------------------------------------------------------- |
| `--forest`      | `oklch(0.285 0.052 152.5)` | `#173b28`               | Primary surface background, agricultural bedrock tone             |
| `--forest-deep` | `oklch(0.215 0.046 153.2)` | `#0e2619`               | High-contrast drawer panels, modals, and navigation backing       |
| `--sage`        | `oklch(0.680 0.075 146.0)` | `#7da88d`               | Supporting botanical accents, inactive tabs, secondary borders    |
| `--leaf`        | `oklch(0.740 0.145 148.5)` | `#34d399`               | In-stock badges, confirmed orders, verified farmer credentials    |
| `--grain`       | `oklch(0.785 0.165 72.5)`  | `#eab308`               | Primary brand accent, harvest gold buttons, serving token numbers |
| `--paper`       | `oklch(0.965 0.015 88.5)`  | `#faf8f2`               | Primary high-contrast text, card headers, active labels           |
| `--ivory`       | `oklch(0.940 0.022 86.0)`  | `#f3eee3`               | Warm natural cream background for elevated light surfaces         |
| `--ink`         | `oklch(0.185 0.038 152.6)` | `#12241a`               | Deep charcoal for text displayed on harvest gold buttons          |

---

### 2.2 Typography Scale

The typographic hierarchy combines an expressive, condensed display font with a clean, readable neutral sans-serif and a monospace typeface for tabular tokens and queue counters.

| Family Token     | Font Face          | Fallback Stack                                              | Role & Usage                                                     |
| :--------------- | :----------------- | :---------------------------------------------------------- | :--------------------------------------------------------------- |
| `--font-display` | **Anton**          | `system-ui, sans-serif`                                     | Major headlines, brand logo, serving token counters              |
| `--font-sans`    | **Inter**          | `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` | Body text, form inputs, button labels, descriptions              |
| `--font-mono`    | **JetBrains Mono** | `"Courier New", monospace`                                  | Token codes (`A-001`), timestamps, currency figures, status tags |

#### Type Hierarchy:

- **Display 1 (Hero Title):** `text-5xl sm:text-6xl lg:text-7xl leading-[0.92] tracking-tight font-display`
- **Display 2 (Section Title):** `text-3xl sm:text-4xl tracking-tight font-display`
- **Display 3 (Card Title):** `text-2xl tracking-wide font-display`
- **Body Large:** `text-base leading-relaxed font-sans`
- **Body Default:** `text-sm leading-normal font-sans`
- **Body Small:** `text-xs leading-normal font-sans`
- **Micro Label / Monospace Tag:** `text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.22em]`

---

### 2.3 Elevation & Shadows

AGRONEX uses restrained elevation tiers rather than diffuse blur to preserve contrast and avoid GPU compositing slowdowns.

```css
:root {
  --shadow-subtle: 0 1px 3px 0 rgb(0 0 0 / 0.12), 0 1px 2px -1px rgb(0 0 0 / 0.08);
  --shadow-card: 0 4px 8px -1px rgb(0 0 0 / 0.18), 0 2px 4px -2px rgb(0 0 0 / 0.12);
  --shadow-elevated: 0 12px 24px -4px rgb(0 0 0 / 0.25), 0 4px 8px -4px rgb(0 0 0 / 0.15);
  --shadow-spotlight: 0 0 30px -5px oklch(0.785 0.165 72.5 / 0.25);
}
```

- **`--shadow-subtle`:** Used for interactive chips, secondary buttons, and table rows.
- **`--shadow-card`:** Used for standard marketplace cards, notification panels, and dashboard stats.
- **`--shadow-elevated`:** Used for modals, floating drawers, and the Gemini AI assistant.
- **`--shadow-spotlight`:** Used for staged active focus states on inputs and purchase forms.

---

### 2.4 Border Radii

- **Small (`--radius-sm`):** `calc(0.85rem - 4px) = 0.6rem` (Input controls, badge tags)
- **Medium (`--radius-md`):** `calc(0.85rem - 2px) = 0.725rem` (Buttons, dropdowns)
- **Large (`--radius-lg`):** `0.85rem` (Sub-cards, list items)
- **Extra Large (`--radius-xl`):** `1.1rem` (Dialogs, hero containers, floating assistant)
- **Pill:** `9999px` (Status indicators, category chips)

---

## 3. Core Component Guidelines

### 3.1 Primary Buttons

- **Background:** `bg-grain` (`oklch(0.785 0.165 72.5)`)
- **Text:** `text-ink` (`oklch(0.185 0.038 152.6)`)
- **Font:** `font-semibold text-sm`
- **Interaction:** `btn-press motion-squash` (100ms snappy response, -1px translation on hover, scale 0.97 on press).
- **Target Size:** Minimum $44 \times 44\text{px}$ touch target on mobile viewports.

### 3.2 Marketplace Listing Cards

- **Container:** `glass border border-white/10 rounded-3xl p-6 motion-anticipate motion-stage-focus`
- **Price Tag:** `font-bold text-2xl text-grain font-sans`
- **Quantity Badge:** Inset panel showing Available Stock vs Minimum Order Quantity (MOQ).
- **Farmer Tag:** Displays verified farmer code and district/state location.

### 3.3 Government Procurement Token Boards

- **Now Serving Number:** `font-mono text-7xl font-bold text-grain`
- **Watermark:** Faint display watermark of token number in the background for instant legibility from a distance.
- **Queue Progress:** Displays estimated wait minutes, farmers ahead, and centre operational status.

### 3.4 Gemini AI Floating Assistant

- **Launcher:** Round button (`size-14 rounded-full bg-grain text-ink`) with gentle floating arc (`motion-arc-float`) and secondary pulse ring.
- **Window:** Responsive floating drawer (`max-w-[420px] h-[580px] rounded-3xl glass-elevated`) with voice input controls and disclaimer banner.

---

## 4. Accessibility & Multilingual Rules

1. **Text Contrast Ratio:** All primary text meets or exceeds WCAG 2.1 AA standards ($>4.5:1$ for normal body text, $>7:1$ for display headings).
2. **Right-to-Left (RTL) Layout:** Automatically switches document directionality (`dir="rtl"`) when Urdu is selected.
3. **No Decorative Animations on Numbers:** Prices, quantities, and digital token numbers are never deformed or scaled in ways that could cause visual misreading.
4. **Reduced Motion Default:** Automatically eliminates transform motion when the user has enabled `prefers-reduced-motion`.
