import type { Config } from "tailwindcss";

// Design tokens — dark, cover-art-forward "personal media library" direction.
// Modeled on the genre conventions Achriom's own description implies
// (poster/cover grids, taste-driven, AI-assistant feel) rather than a
// pixel copy, since no verified visual reference was available.
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        base: {
          DEFAULT: "#0C0C10",
          surface: "#16161D",
          raised: "#1D1D26",
          border: "#2A2A35",
        },
        ink: {
          DEFAULT: "#EDEDF2",
          soft: "#B4B4C2",
          faint: "#7A7A8C",
        },
        accent: {
          DEFAULT: "#6C5CE7",
          bright: "#8577F5",
          dim: "#4E3FC4",
          soft: "rgba(108,92,231,0.14)",
        },
        gold: {
          DEFAULT: "#E8B84B",
        },
        danger: {
          DEFAULT: "#E5484D",
          soft: "rgba(229,72,77,0.14)",
        },
      },
      fontFamily: {
        display: ["var(--font-sora)", "sans-serif"],
        body: ["var(--font-inter)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      boxShadow: {
        card: "0 1px 0 rgba(0,0,0,0.2), 0 8px 24px rgba(0,0,0,0.35)",
        glow: "0 0 0 1px rgba(108,92,231,0.4), 0 8px 24px rgba(108,92,231,0.15)",
      },
      borderRadius: {
        card: "10px",
      },
      backgroundImage: {
        "accent-gradient": "linear-gradient(135deg, #6C5CE7 0%, #5B8DEF 100%)",
      },
    },
  },
  plugins: [],
};

export default config;
