# AGRONEX Motion Design Guidelines & Animation Principles

## 1. Objectives

Motion in AGRONEX serves practical, functional purposes:

- Communicates system status clearly and immediately.
- Guides farmer and buyer visual focus toward relevant actions.
- Reassures users during transactional commitments (bookings, orders, negotiations).
- Reinforces spatial mental models between channels (Govt MSP vs Direct Marketplace).
- Never introduces artificial latency or delays in high-frequency workflows.

---

## 2. Timing Presets & Easing Curves

All platform animations are governed by centralized tokens in `src/styles.css` and constants in `src/lib/motion.ts`.

### 2.1 Snappy Timing Scale

| Token Name                    | Milliseconds | Use Cases                                                       |
| :---------------------------- | :----------- | :-------------------------------------------------------------- |
| `MOTION_TIMING.BUTTON_PRESS`  | `100ms`      | Primary/secondary button press, checkbox toggle, icon clicks    |
| `MOTION_TIMING.HOVER`         | `150ms`      | Card hover elevation, navigation pill highlight, link underline |
| `MOTION_TIMING.DROPDOWN`      | `180ms`      | Language selector menu, sort dropdowns, filter popovers         |
| `MOTION_TIMING.STANDARD`      | `240ms`      | Form state transitions, tab switching, notification badge pop   |
| `MOTION_TIMING.PANEL_DRAWER`  | `300ms`      | Mobile navigation drawer, filter drawer, chat drawer            |
| `MOTION_TIMING.COMPLEX_MODAL` | `360ms`      | Purchase request modal, counteroffer dialog, quotation review   |
| `MOTION_TIMING.CELEBRATION`   | `650ms`      | Confirmed order particle burst, booking milestone glow          |

---

### 2.2 Easing Curves

```css
:root {
  --ease-natural: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-snappy: cubic-bezier(0.2, 0, 0, 1);
  --ease-anticipate: cubic-bezier(0.36, 0, 0.66, -0.56);
  --ease-spring: cubic-bezier(0.175, 0.885, 0.32, 1.275);
  --ease-squash: cubic-bezier(0.34, 1.56, 0.64, 1);
}
```

- **Natural Deceleration (`--ease-natural`):** Simulates friction and inertia; used for dialogs, drawers, and page content entry.
- **Snappy Curve (`--ease-snappy`):** Provides instant initial velocity; used for button responses and hover states.
- **Anticipation Curve (`--ease-anticipate`):** Subtle preparatory wind-up before motion begins.
- **Spring Curve (`--ease-spring`):** Natural settle without oscillation; used for badges, checkmarks, and modal boundaries.
- **Squash Curve (`--ease-squash`):** Elastic deformation and rebound for interactive toggles and button clicks.

---

## 3. The Ten Animation Principles in AGRONEX

### 3.1 Principle 1: Squash and Stretch

- **Definition:** Elements deform elastically during sudden acceleration or contact to convey volume and tactile responsiveness.
- **Implementation in Agronex:**
  - Applied via utility `.btn-press` and `.motion-squash`.
  - On pointer activation (`:active`), buttons compress slightly to `scale(0.96, 1.03)` or `scale(0.97) translateY(1px)` before rebounding.
  - **Constraint:** Never deform text, numbers, or currency symbols. The transform applies strictly to container surfaces.

### 3.2 Principle 2: Anticipation — Wind-up

- **Definition:** Prepares the viewer's eye for an upcoming action through a subtle reverse preparatory movement.
- **Implementation in Agronex:**
  - Applied via `.motion-anticipate`.
  - On hover, marketplace listing cards and stakeholder entry cards execute a subtle 2px downward dip and scale compression (`translateY(2px) scale(0.99)`) during the first 35% of the curve before smoothly rising `-4px`.

### 3.3 Principle 3: Staging — Directing the Focus

- **Definition:** Guides user attention toward the single most significant element on screen, preventing distraction.
- **Implementation in Agronex:**
  - Applied via `.motion-stage-focus` and backdrop spotlight rings (`--shadow-spotlight`).
  - Active purchase dialogs and the live token desk dim surrounding elements and illuminate the operational area with a soft gold halo.

### 3.4 Principle 4: Pose to Pose

- **Definition:** Transitions between distinct, well-defined key poses rather than indeterminate linear drifts.
- **Implementation in Agronex:**
  - Applied via keyframes: `slide-in-up`, `slide-in-right`, and `scale-enter`.
  - Used for drawer open/closed states, chat message arrivals, and language menu toggles.

### 3.5 Principle 5: Follow Through & Spring Settling

- **Definition:** Parts of an object continue moving after the main mass stops, settling into place naturally.
- **Implementation in Agronex:**
  - Applied via `.motion-spring-settle` and `spring-settle` keyframes.
  - Modal dialogues and toast alerts slightly overshoot their final boundary (`scale(1.02)`) before resting at `scale(1.0)`.

### 3.6 Principle 6: Slow In and Slow Out

- **Definition:** Objects accelerate smoothly from rest and decelerate smoothly before stopping, avoiding rigid robotic motion.
- **Implementation in Agronex:**
  - Powered by `--ease-natural: cubic-bezier(0.16, 1, 0.3, 1)`.
  - Applied across page transitions (`.animate-rise`), dropdown menus, and sidebar collapsibles.

### 3.7 Principle 7: Moving in Arcs

- **Definition:** Natural biological and fluid motions follow curved or parabolic trajectories rather than straight mechanical vectors.
- **Implementation in Agronex:**
  - Applied via `.motion-arc-float`.
  - The floating Gemini AI assistant launcher executes an elliptical floating trajectory (`translate(2px, -4px) -> translate(-2px, -2px) -> translate(0, 0)`), signaling helpful presence without distraction.

### 3.8 Principle 8: Secondary Action

- **Definition:** An additional minor animation that supports and enriches the main action without overpowering it.
- **Implementation in Agronex:**
  - Applied via `.motion-secondary-ring` and `.motion-secondary-badge`.
  - The live serving counter number features an expanding pulse ring; unread messages emit a subtle ping; and AI translation status indicators pulse during active inference.

### 3.9 Principle 9: Snappy Timing

- **Definition:** Frequent interactions must feel instant and direct, eliminating perceived sluggishness.
- **Implementation in Agronex:**
  - All micro-interactions complete within 100–180ms.
  - Network requests, counter advancement, and database commits are never artificially delayed to accommodate visual animations.

### 3.10 Principle 10: Exaggerated Feedback

- **Definition:** Amplifying visual feedback for meaningful achievements to create emotional satisfaction.
- **Implementation in Agronex:**
  - Applied via `triggerCelebrationBurst()` in `src/lib/motion.ts` and `.motion-celebrate`.
  - Triggered upon:
    1. Government slot booking confirmation.
    2. Purchase proposal submitted to farmer.
    3. Counteroffer accepted and order generated.
    4. Enterprise bulk requirement published.
    5. Order payment marked as completed.
  - **Security & Integrity Rule:** Only triggered upon actual backend HTTP 200/201 response. Never displayed for failed or speculative operations.

---

## 4. Accessibility & Reduced Motion Protocol

Every motion utility is fully overridden by the global accessibility query in `src/styles.css`:

```css
@media (prefers-reduced-motion: reduce) {
  *,
  ::before,
  ::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }

  .motion-squash,
  .btn-press,
  .motion-anticipate,
  .motion-arc-float,
  .motion-secondary-ring,
  .motion-secondary-badge,
  .motion-celebrate,
  .skeleton-shimmer,
  .animate-rise {
    animation: none !important;
    transform: none !important;
    transition: opacity 0.05s ease-in-out !important;
  }
}
```

The programmatic hook `useReducedMotion()` in `src/lib/motion.ts` dynamically halts procedural celebration particles if the user or operating system has enabled reduced motion.
