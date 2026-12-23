import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          950: "#050d0a",
          900: "#0a1712",
          800: "#11241c",
          700: "#193529",
          500: "#10b981",
          400: "#34d399",
        },
      },
    },
  },
  plugins: [],
};

export default config;
