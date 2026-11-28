# AGRONEX — Botanical Green Design System Specification

**Version:** 2.0.0  
**Phase:** 7.3 Visual Transformation  
**Target Environment:** Web & Mobile Web Responsive  
**Theme:** Botanical Green & Agricultural Earth  

---

## 1. Design Philosophy

The AGRONEX interface is crafted specifically for Indian farmers, mandi procurement officials, individual consumers, and enterprise agri-businesses. It eschews generic corporate SaaS templates, harsh high-contrast black backgrounds, and sterile white cards in favor of a soothing, grounded **Botanical Green** color architecture.

```mermaid
flowchart TD
    Canvas["#D2DFCC<br/>Main Sage Canvas"] --> Card["#E3EBDD<br/>Card & Form Surfaces"]
    Card --> Secondary["#B7C9AE<br/>Soft Insets & Pills"]
    Card --> Interactive["#426B50<br/>Primary Action CTA"]
    Interactive --> Nav["#203E2C<br/>Deep Forest Navigation"]
    Canvas --> TextHead["#203E2C<br/>Headings & Titles"]
    Card --> TextBody["#4D6453<br/>Subtitles & Metadata"]
    Card --> Border["#A9BDA4<br/>Subtle Structural Borders"]
```

---

## 2. Official Botanical Green Color Palette

| Token Role | Hex Code | Tailwind / CSS Variable | Contrast Ratio & Usage |
| :--- | :--- | :--- | :--- |
| **Main Canvas Background** | `#D2DFCC` | `var(--botanical-canvas)` | Universal application background; light sage-green surface. |
| **Primary Card & Form Surface** | `#E3EBDD` | `var(--botanical-surface)` | Card containers, modals, table bodies, input surfaces. |
| **Secondary Soft Surface** | `#B7C9AE` | `var(--botanical-secondary)` | Inset statistics panels, subtle tabs, active filter highlights. |
| **Botanical Accent / Leaf** | `#89A383` | `var(--botanical-accent)` | Secondary badges, progress bars, organic highlights. |
| **Primary Interactive Colour** | `#426B50` | `var(--botanical-primary)` | Primary CTA buttons, active state toggles, icons, links. |
| **Deep Forest Navigation & Text**| `#203E2C` | `var(--botanical-deep)` | Left sidebar navigation, modal backdrops, primary headings. |
| **Secondary Typography** | `#4D6453` | `var(--botanical-text-sub)` | Subtitles, helper text, form labels, timestamp metadata. |
| **Subtle Structural Border** | `#A9BDA4` | `var(--botanical-border)` | Card dividers, table grid lines, input outline strokes. |

> [!IMPORTANT]
> Pure white (`#FFFFFF`) and pure black (`#000000`) must never be used as dominant canvas backgrounds. All visual surfaces derive harmoniously from natural chlorophyll and soil hues.

---

## 3. Typography Hierarchy & Multi-Script Stack

Previous poster-like condensed display typography (Anton) has been replaced with a high-legibility, multi-script typographic system that renders smoothly across English, Devanagari, Gurmukhi, Bengali, Tamil, Telugu, Kannada, Malayalam, and Nastaliq scripts:

```css
font-family: 'Inter', 'Manrope', 'Noto Sans Devanagari', 'Noto Sans Gurmukhi',
             'Noto Sans Bengali', 'Noto Sans Tamil', 'Noto Sans Telugu',
             'Noto Sans Kannada', 'Noto Sans Malayalam', system-ui, sans-serif;
```

### Typographic Scale
- **H1 Page Title:** 24px - 32px (`text-2xl sm:text-3xl`), font-extrabold (`font-extrabold`), `#203E2C`.
- **H2 Section Header:** 18px - 22px (`text-lg sm:text-xl`), font-bold (`font-bold`), `#203E2C`.
- **H3 Card Title:** 15px - 18px (`text-base sm:text-lg`), font-bold (`font-bold`), `#203E2C`.
- **Body Text:** 12px - 14px (`text-xs sm:text-sm`), font-normal (`font-normal`), `#4D6453`.
- **Micro-Copy & Tokens:** 10px - 11px (`text-[10px] font-mono`), uppercase tracking-wider.

---

## 4. UI Component Patterns

### 4.1 Cards & Containers
```tsx
<div className="rounded-2xl border border-[#A9BDA4]/60 bg-[#E3EBDD]/95 p-5 shadow-sm hover:shadow-md hover:border-[#426B50]/40 transition-all">
  {/* Card Content */}
</div>
```

### 4.2 Interactive Action Buttons
- **Primary CTA:**
  ```tsx
  <button className="rounded-xl bg-[#426B50] px-4 py-2 text-xs font-semibold text-[#E3EBDD] hover:bg-[#203E2C] shadow-sm transition-all">
    Confirm Action
  </button>
  ```
- **Secondary Action:**
  ```tsx
  <button className="rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/40 px-3.5 py-2 text-xs font-semibold text-[#203E2C] hover:bg-[#D2DFCC] transition-colors">
    Cancel / Back
  </button>
  ```

### 4.3 Form Inputs & Select Controls
```tsx
<input className="w-full rounded-xl border border-[#A9BDA4] bg-[#D2DFCC]/30 px-3.5 py-2 text-xs text-[#203E2C] placeholder:text-[#4D6453]/60 focus:border-[#426B50] focus:outline-none" />
```

### 4.4 Inset Status Pills & Badges
- **Active / Verified:** `rounded-full bg-[#426B50]/15 text-[#426B50] border border-[#426B50]/30 px-2.5 py-0.5 text-[10px] font-semibold`
- **Quality Grade:** `rounded-full bg-[#89A383]/20 text-[#203E2C] border border-[#89A383]/40 px-2.5 py-0.5 text-[10px] font-semibold`
- **Pending / Waiting:** `rounded-full bg-amber-500/15 text-amber-800 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-semibold`
