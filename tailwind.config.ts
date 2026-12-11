import type { Config } from "tailwindcss";

/**
 * "Coach's logbook" palette: one tinted dark-neutral ramp, one warm
 * accent for primary actions and the current user, teal for "in bonus
 * range". Rules: .claude/rules/ui-conventions.md (Design system).
 *
 * Existing token names were kept and remapped so every page moves to the
 * new palette at once. Values are solid colours rather than rgba so
 * Tailwind opacity modifiers (border-line/60, bg-primary/10) keep working;
 * `line` is the 8% white border pre-blended on the surface colour.
 */
const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: {
          DEFAULT: "#0D1020",
          // Inset fills inside cards: inputs, pills, bar tracks
          secondary: "#0D1020",
        },
        card: {
          DEFAULT: "#161A2E",
          hover: "#1E2340",
        },
        // Raised surface: the current user's row, hovered rows, menus
        raised: "#1E2340",
        // Text: 15.7 / 8.0 / 6.0:1 on the page, ≥4.8:1 on every surface
        foreground: "#E8EAF2",
        muted: "#A3A8BF",
        faint: "#8A90A8",
        // The one accent: primary actions and the current user only.
        // Text on an accent fill is `text-background` (9.1:1); white
        // would be 2.1:1.
        primary: {
          DEFAULT: "#F0A35E",
          dark: "#E8954B",
          light: "#F0A35E",
        },
        // "In bonus range" and positive states
        teal: "#5EC4B6",
        line: {
          DEFAULT: "#292C3F",
          light: "#373A4B",
          // Form-control outlines: ≥3:1 against the input fill and the
          // surface (WCAG 1.4.11). DEFAULT is for dividers only.
          strong: "#646A82",
        },
        strava: {
          DEFAULT: "#FC4C02",
          // Brand orange as small text on its own 10% tint: 5.1:1
          light: "#fd6a2c",
        },
        success: "#5EC4B6",
        // warning / info are being retired screen by screen (one accent +
        // teal); kept until their last usages are restyled.
        warning: "#f59e0b",
        error: {
          DEFAULT: "#f87171",
          // Solid fill behind white text (destructive button): 4.8:1
          dark: "#dc2626",
        },
        info: "#60a5fa",
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
      },
      keyframes: {
        // Recap slides: a short rise-and-fade as each slide appears
        "recap-in": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "recap-in": "recap-in 320ms cubic-bezier(0.16, 1, 0.3, 1)",
      },
      boxShadow: {
        // Floating menus only; neutral, never coloured
        card: "0 12px 24px -8px rgba(0, 0, 0, 0.45)",
      },
    },
  },
  plugins: [],
};

export default config;
