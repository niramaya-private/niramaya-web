import type { Config } from "tailwindcss";
import preset from "./tailwind.preset.js";

// Every design token resolves through the preset to the CSS custom properties in src/app/tokens.css.
// This app carries no hardcoded hex values.

export default {
  presets: [preset],
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {} },
  plugins: [],
} satisfies Config;
