import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Barlow", "system-ui", "sans-serif"],
        display: ['"Barlow Condensed"', "Barlow", "sans-serif"],
      },
      colors: {
        ink: "#1d2433",
        paper: "#f6f1e4",
        brand: { DEFAULT: "#3b5bdb", dark: "#2b46b3" },
      },
    },
  },
  plugins: [],
};
export default config;
