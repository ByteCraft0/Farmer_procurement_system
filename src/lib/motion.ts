/**
 * AGRONEX Centralized Motion System & Animation Principles Engine
 *
 * Implements the 10 Core Animation Principles:
 * 1. Squash and Stretch (elastic deformation on interactive elements)
 * 2. Anticipation (brief wind-up preparatory motion before actions)
 * 3. Staging (guiding user attention with visual contrast & spatial focus)
 * 4. Pose to Pose (clear, consistent animation key states)
 * 5. Follow Through (natural settling with spring damping)
 * 6. Slow In and Slow Out (natural cubic-bezier acceleration & deceleration)
 * 7. Moving in Arcs (curved motion paths for expressive floating components)
 * 8. Secondary Action (supporting feedback, unread indicators, status pings)
 * 9. Snappy Timing (80-150ms button feedback, 180-280ms panel transitions)
 * 10. Exaggerated Feedback (celebration bursts upon verified backend confirmations)
 *
 * Fully respects `prefers-reduced-motion: reduce`.
 */

import { useEffect, useState } from "react";

// Timing presets in milliseconds (Principle 9: Snappy Timing)
export const MOTION_TIMING = {
  INSTANT: 0,
  BUTTON_PRESS: 100, // 80-150ms
  HOVER: 150, // 100-180ms
  DROPDOWN: 180, // 150-220ms
  STANDARD: 240, // 180-300ms
  PANEL_DRAWER: 300, // 250-350ms
  COMPLEX_MODAL: 380, // 300-500ms
  CELEBRATION: 650, // Exaggerated feedback
  RIPPLE: 450,
} as const;

// Easing presets (Principle 6: Slow In & Slow Out, Principle 1: Squash & Stretch)
export const MOTION_EASING = {
  // Slow In and Slow Out - Natural organic deceleration
  NATURAL: "cubic-bezier(0.16, 1, 0.3, 1)",
  // Snappy timing for rapid controls
  SNAPPY: "cubic-bezier(0.2, 0, 0, 1)",
  // Anticipation wind-up
  ANTICIPATE: "cubic-bezier(0.36, 0, 0.66, -0.56)",
  // Spring follow-through settling
  SPRING: "cubic-bezier(0.175, 0.885, 0.32, 1.275)",
  // Squash and stretch elastic release
  SQUASH: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  // Smooth symmetric transitions
  SMOOTH: "cubic-bezier(0.4, 0, 0.2, 1)",
} as const;

/**
 * Hook to reactively observe user's `prefers-reduced-motion` preference.
 * When enabled, animations must bypass translation/scale and render immediate
 * or subtle opacity transitions.
 */
export function useReducedMotion(): boolean {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);

    const listener = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener("change", listener);
    return () => mediaQuery.removeEventListener("change", listener);
  }, []);

  return prefersReducedMotion;
}

/**
 * Principle 10: Exaggerated Feedback
 * Triggers a restrained celebratory visual wave on meaningful verified achievements
 * (e.g. crop listing published, procurement slot confirmed, order paid).
 * Will silently no-op if user prefers reduced motion.
 */
export function triggerCelebrationBurst(originX?: number, originY?: number): void {
  if (typeof window === "undefined") return;

  const mediaQuery = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  if (mediaQuery?.matches) return;

  const container = document.createElement("div");
  container.className = "agronex-celebration-canvas";
  container.style.position = "fixed";
  container.style.inset = "0";
  container.style.pointerEvents = "none";
  container.style.zIndex = "9999";
  container.style.overflow = "hidden";

  const x = originX ?? window.innerWidth / 2;
  const y = originY ?? window.innerHeight / 2;

  // Create 12 restrained harvest-themed micro-particles (wheat gold, leaf green, warm ivory)
  const colors = ["#d4af37", "#4ade80", "#fef08a", "#86efac", "#e2e8f0"];
  const particleCount = 14;

  for (let i = 0; i < particleCount; i++) {
    const particle = document.createElement("div");
    const angle = (i / particleCount) * 2 * Math.PI + (Math.random() * 0.4 - 0.2);
    const distance = 40 + Math.random() * 65;
    const destX = Math.cos(angle) * distance;
    const destY = Math.sin(angle) * distance - 20; // slight upward bias
    const color = colors[i % colors.length] || "#d4af37";

    particle.style.position = "absolute";
    particle.style.left = `${x}px`;
    particle.style.top = `${y}px`;
    particle.style.width = "6px";
    particle.style.height = "6px";
    particle.style.borderRadius = i % 2 === 0 ? "50%" : "2px";
    particle.style.backgroundColor = color;
    particle.style.boxShadow = `0 0 8px ${color}88`;
    particle.style.transition = `transform ${MOTION_TIMING.CELEBRATION}ms ${MOTION_EASING.NATURAL}, opacity ${MOTION_TIMING.CELEBRATION}ms ease-out`;
    particle.style.transform = "translate(-50%, -50%) scale(1)";
    particle.style.opacity = "1";

    container.appendChild(particle);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        particle.style.transform = `translate(calc(-50% + ${destX}px), calc(-50% + ${destY}px)) scale(0.4) rotate(${Math.random() * 180}deg)`;
        particle.style.opacity = "0";
      });
    });
  }

  document.body.appendChild(container);

  setTimeout(() => {
    container.remove();
  }, MOTION_TIMING.CELEBRATION + 100);
}
