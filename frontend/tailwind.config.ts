import type { Config } from "tailwindcss";
import { theme } from "./src/theme";

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: theme.colors.primary,
        secondary: theme.colors.secondary,
        background: theme.colors.background,
        text: theme.colors.text,
        border: theme.colors.border,
        success: theme.colors.success,
        warning: theme.colors.warning,
        danger: theme.colors.danger,
      },
    },
  },
  plugins: [],
} satisfies Config;
