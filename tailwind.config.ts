import type { Config } from "tailwindcss";

// Every design token resolves through the preset to the CSS custom properties in src/app/tokens.css.
// This app carries no hardcoded hex values.
const preset = require("./tailwind.preset.js");

export default {
  presets: [preset],
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {} },
  plugins: [],
} satisfies Config;
