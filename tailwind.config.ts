import type { Config } from "tailwindcss";

// Design tokens matched to the Achriom-style spec (dark, Notion/Spotify/
// Letterboxd influenced). Light mode inverts surfaces, keeps accents.
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        base: {
          DEFAULT: "#0F1117",
          surface: "#171A22",
          raised: "#20242D",
          border: "#2A2E3A",
        },
        ink: {
          DEFAULT: "#F5F6FA",
          soft: "#B7BAC6",
          faint: "#7B7F8E",
        },
        accent: {
          // Backed by CSS custom properties (set in globals.css, overridden
          // at runtime by PreferencesProvider) so the accent color picker in
          // Settings → Appearance can change these live without a rebuild.
          DEFAULT: "rgb(var(--accent-rgb) / <alpha-value>)",
          bright: "rgb(var(--accent-bright-rgb) / <alpha-value>)",
          dim: "rgb(var(--accent-dim-rgb) / <alpha-value>)",
          soft: "rgb(var(--accent-rgb) / 0.14)",
        },
        teal: {
          DEFAULT: "#45D9B8",
          soft: "rgba(69,217,184,0.14)",
        },
        success: { DEFAULT: "#42D17A", soft: "rgba(66,209,122,0.14)" },
        warning: { DEFAULT: "#F6B545", soft: "rgba(246,181,69,0.14)" },
        danger: { DEFAULT: "#FF5D73", soft: "rgba(255,93,115,0.14)" },
        gold: { DEFAULT: "#F6B545" },
      },
      fontFamily: {
        display: ["var(--font-inter)", "sans-serif"],
        body: ["var(--font-inter)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      boxShadow: {
        card: "0 1px 0 rgba(0,0,0,0.2), 0 8px 24px rgba(0,0,0,0.35)",
        glow: "0 0 0 1px rgba(109,124,255,0.4), 0 8px 24px rgba(109,124,255,0.15)",
      },
      borderRadius: {
        card: "14px",
      },
      backgroundImage: {
        "accent-gradient": "linear-gradient(135deg, #6D7CFF 0%, #45D9B8 100%)",
      },
      transitionDuration: {
        200: "200ms",
      },
    },
  },
  plugins: [],
};

export default config;
