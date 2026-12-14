import type { Config } from "tailwindcss";

// Theme the existing utilities, including hover/focus states and @apply components.
// Keep solid action fills independent from foreground colors on dark surfaces.
const panel = "rgb(var(--ts-panel) / <alpha-value>)";
const config: Config = {
  darkMode: "selector",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: "var(--ts-bg)",
          ink: "var(--ts-ink)",
          muted: "var(--ts-muted)",
          indigo: "var(--ts-indigo)",
          indigoDark: "#3730a3",
          indigoSoft: "#eef2ff",
          violet: "#7c3aed",
          green: "#1ecc90",
          navy: "#0f0a2a",
        },
        slate: {
          50: "var(--ts-subtle, #f8fafc)",
          100: "var(--ts-raised, #f1f5f9)",
          200: "rgb(var(--ts-line) / <alpha-value>)",
          300: "var(--ts-edge, #cbd5e1)",
          400: "var(--ts-faint, #94a3b8)",
          500: "var(--ts-caption)",
          600: "var(--ts-secondary, #475569)",
          700: "var(--ts-body, #334155)",
          800: "var(--ts-heading, #1e293b)",
        },
        indigo: {
          50: "rgb(var(--ts-accent-soft) / <alpha-value>)",
          100: "rgb(var(--ts-accent-tint) / <alpha-value>)",
          200: "var(--ts-accent-line, #c7d2fe)",
          300: "var(--ts-accent-focus, #a5b4fc)",
          600: "var(--ts-accent, #4f46e5)",
        },
        emerald: {
          50: "var(--ts-success-soft, #ecfdf5)",
          100: "var(--ts-success-tint, #d1fae5)",
          200: "var(--ts-success-line, #a7f3d0)",
          700: "var(--ts-success, #047857)",
        },
        red: {
          50: "var(--ts-error-soft, #fef2f2)",
          100: "var(--ts-error-tint, #fee2e2)",
          200: "var(--ts-error-line, #fecaca)",
          700: "var(--ts-error, #b91c1c)",
        },
        amber: {
          50: "rgb(var(--ts-gold-soft) / <alpha-value>)",
          100: "var(--ts-gold-tint, #fef3c7)",
          200: "var(--ts-gold-line, #fde68a)",
          300: "var(--ts-gold-edge, #fcd34d)",
          700: "var(--ts-gold, #b45309)",
        },
        blue: {
          50: "var(--ts-info-soft, #eff6ff)",
          200: "var(--ts-info-line, #bfdbfe)",
          700: "var(--ts-info, #1d4ed8)",
        },
      },
      backgroundColor: {
        white: panel,
        indigo: { 700: "var(--ts-primary, #4338ca)", 800: "var(--ts-primary-hover, #3730a3)" },
      },
      ringOffsetColor: { white: panel },
      textColor: {
        slate: { 900: "var(--ts-ink)" },
        indigo: {
          700: "var(--ts-indigo)",
          800: "var(--ts-accent-text, #3730a3)",
          900: "var(--ts-accent-text, #312e81)",
        },
        red: { 600: "var(--ts-error, #dc2626)" },
        emerald: { 600: "var(--ts-success, #059669)" },
        amber: { 600: "var(--ts-gold, #d97706)" },
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          '"Segoe UI"',
          "Roboto",
          "Helvetica",
          "Arial",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          '"Liberation Mono"',
          '"Courier New"',
          "monospace",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 30px -16px rgba(15, 23, 42, 0.12)",
        "card-lg": "0 2px 4px rgba(15, 23, 42, 0.04), 0 24px 48px -20px rgba(15, 23, 42, 0.18)",
        "glow-indigo": "0 8px 24px -8px rgba(67, 56, 202, 0.45)",
        "glow-gold": "0 8px 24px -10px rgba(245, 158, 11, 0.45)",
      },
      animation: {
        "pulse-subtle": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "fade-in": "fadeIn 0.3s ease-out forwards",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
