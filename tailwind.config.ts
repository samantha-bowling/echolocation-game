import tailwindcssAnimate from "tailwindcss-animate";
import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        sans: ['Space Grotesk', 'sans-serif'],
        mono: ['IBM Plex Mono', 'monospace'],
        display: ['Space Grotesk', 'sans-serif'],
        // Analog sonar console
        stencil: ['"Stardos Stencil"', 'serif'],
        nixie: ['"Nixie One"', 'serif'],
        marker: ['"Permanent Marker"', 'cursive'],
        crt: ['VT323', 'monospace'],
        typewriter: ['"Special Elite"', '"Courier New"', 'monospace'],
        label: ['"Share Tech Mono"', 'monospace'],
      },
      colors: {
        // Analog sonar console palette (theme-independent: the console is always dark)
        sonar: {
          phosphor: "rgb(var(--sonar-phosphor) / <alpha-value>)",
          amber: "#FFB238",
          nixie: "#FF8A2A",
          text: "#E3DFD0",
          dim: "#BDB8A6",
          grease: "#F0E2A0",
          ink: "#262118",
          paper: "#EFE8D5",
          stamp: "#B42A1A",
          "stamp-blue": "#1E4F8C",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        echo: {
          ping: "hsl(var(--echo-ping))",
          success: "hsl(var(--echo-success))",
          warning: "hsl(var(--echo-warning))",
          faint: "hsl(var(--echo-faint))",
          ghost: "hsl(var(--echo-ghost))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: {
            height: "0",
          },
          to: {
            height: "var(--radix-accordion-content-height)",
          },
        },
        "accordion-up": {
          from: {
            height: "var(--radix-accordion-content-height)",
          },
          to: {
            height: "0",
          },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "ping-pulse": "ping-pulse 0.6s cubic-bezier(0.4, 0, 0.6, 1)",
        "ripple": "ripple 0.4s ease-out",
        "fade-in": "fade-in 0.15s ease-out",
        "scale-in": "scale-in 0.09s ease-out",
        "pulse-slow": "pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
      transitionDuration: {
        'snap': '90ms',
        'smooth': '150ms',
        'fluid': '220ms',
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
