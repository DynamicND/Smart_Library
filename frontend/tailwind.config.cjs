// Original Stitch design tokens. Dashboard variants preserve its separate palette and typography.
module.exports = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: { extend: {
    "colors": {
      "on-primary-fixed-variant": "#224f39",
      "on-error": "#ffffff",
      "secondary-fixed": "#d9e6de",
      "on-tertiary": "#ffffff",
      "surface-dim": "#dadad8",
      "surface-container-low": "#f4f4f2",
      "on-primary-container": "#9fcfb2",
      "on-primary": "#ffffff",
      "primary-container": "#2d5a43",
      "inverse-primary": "#a1d1b4",
      "tertiary": "#5b2d2f",
      "on-error-container": "#93000a",
      "tertiary-container": "#764345",
      "primary-fixed": "#bceecf",
      "surface-container-high": "#e8e8e6",
      "primary-fixed-dim": "#a1d1b4",
      "on-secondary-fixed": "#131e19",
      "on-secondary-fixed-variant": "#3e4944",
      "on-tertiary-fixed-variant": "#69393b",
      "surface-container": "#eeeeec",
      "on-primary-fixed": "#002112",
      "on-surface": "#1a1c1b",
      "secondary-container": "#d9e6de",
      "primary": "#14422d",
      "error-container": "#ffdad6",
      "tertiary-fixed": "#ffdada",
      "error": "#ba1a1a",
      "tertiary-fixed-dim": "#fab5b6",
      "inverse-on-surface": "#f1f1ef",
      "secondary-fixed-dim": "#bdc9c2",
      "background": "#f9f9f7",
      "secondary": "#55615b",
      "on-tertiary-container": "#f8b3b5",
      "on-tertiary-fixed": "#350f12",
      "outline": "#717973",
      "surface-tint": "#3a674f",
      "surface-bright": "#f9f9f7",
      "surface-container-highest": "#e2e3e1",
      "on-secondary": "#ffffff",
      "surface": "#f9f9f7",
      "on-surface-variant": "#414943",
      "surface-variant": "#e2e3e1",
      "surface-container-lowest": "#ffffff",
      "on-secondary-container": "#5b6761",
      "on-background": "#1a1c1b",
      "outline-variant": "#c0c9c1",
      "inverse-surface": "#2f3130",
      "dashboard-on-tertiary-fixed-variant": "#005236",
      "dashboard-background": "#f7f9fb",
      "dashboard-on-tertiary-container": "#009668",
      "dashboard-outline-variant": "#c6c6cd",
      "dashboard-on-background": "#191c1e",
      "dashboard-secondary-fixed-dim": "#adc6ff",
      "dashboard-primary": "#000000",
      "dashboard-on-surface": "#191c1e",
      "dashboard-surface-container-low": "#f2f4f6",
      "dashboard-on-primary-fixed": "#131b2e",
      "dashboard-primary-container": "#131b2e",
      "dashboard-secondary": "#0058be",
      "dashboard-tertiary-fixed": "#6ffbbe",
      "dashboard-primary-fixed": "#dae2fd",
      "dashboard-on-surface-variant": "#45464d",
      "dashboard-secondary-fixed": "#d8e2ff"
    },
    "borderRadius": {
      "DEFAULT": "0.25rem",
      "lg": "0.5rem",
      "xl": "0.75rem",
      "full": "9999px"
    },
    "spacing": {
      "space-sm": "0.5rem",
      "space-lg": "1.5rem",
      "space-xs": "0.25rem",
      "gutter": "1.5rem",
      "space-md": "1rem",
      "space-xl": "2rem",
      "margin": "2rem"
    },
    "fontFamily": {
      "label-md": [
        "Be Vietnam Pro"
      ],
      "body-md": [
        "Be Vietnam Pro"
      ],
      "headline-md": [
        "Be Vietnam Pro"
      ],
      "mono-sm": [
        "IBM Plex Mono"
      ],
      "headline-lg-mobile": [
        "Be Vietnam Pro"
      ],
      "title-md": [
        "Be Vietnam Pro"
      ],
      "headline-sm": [
        "Be Vietnam Pro"
      ],
      "headline-lg": [
        "Be Vietnam Pro"
      ],
      "label-sm": [
        "Be Vietnam Pro"
      ],
      "body-sm": [
        "Be Vietnam Pro"
      ],
      "mono-md": [
        "IBM Plex Mono"
      ],
      "body-lg": [
        "Be Vietnam Pro"
      ],
      "title-lg": [
        "Be Vietnam Pro"
      ],
      "dashboard-headline-md": [
        "Plus Jakarta Sans"
      ],
      "dashboard-label-lg": [
        "Inter"
      ],
      "dashboard-body-sm": [
        "Inter"
      ],
      "dashboard-display-lg": [
        "Plus Jakarta Sans"
      ],
      "dashboard-label-md": [
        "Inter"
      ],
      "dashboard-body-md": [
        "Inter"
      ],
      "dashboard-label-sm": [
        "Inter"
      ],
      "dashboard-headline-lg": [
        "Plus Jakarta Sans"
      ]
    },
    "fontSize": {
      "label-md": [
        "14px",
        {
          "lineHeight": "20px",
          "fontWeight": "500"
        }
      ],
      "body-md": [
        "14px",
        {
          "lineHeight": "22px",
          "fontWeight": "400"
        }
      ],
      "headline-md": [
        "24px",
        {
          "lineHeight": "32px",
          "letterSpacing": "-0.01em",
          "fontWeight": "600"
        }
      ],
      "mono-sm": [
        "12px",
        {
          "lineHeight": "16px",
          "fontWeight": "500"
        }
      ],
      "headline-lg-mobile": [
        "24px",
        {
          "lineHeight": "32px",
          "letterSpacing": "-0.01em",
          "fontWeight": "600"
        }
      ],
      "title-md": [
        "16px",
        {
          "lineHeight": "24px",
          "fontWeight": "600"
        }
      ],
      "headline-sm": [
        "20px",
        {
          "lineHeight": "28px",
          "fontWeight": "600"
        }
      ],
      "headline-lg": [
        "32px",
        {
          "lineHeight": "40px",
          "letterSpacing": "-0.02em",
          "fontWeight": "600"
        }
      ],
      "label-sm": [
        "12px",
        {
          "lineHeight": "16px",
          "fontWeight": "500"
        }
      ],
      "body-sm": [
        "13px",
        {
          "lineHeight": "18px",
          "fontWeight": "400"
        }
      ],
      "mono-md": [
        "14px",
        {
          "lineHeight": "20px",
          "fontWeight": "400"
        }
      ],
      "body-lg": [
        "16px",
        {
          "lineHeight": "24px",
          "fontWeight": "400"
        }
      ],
      "title-lg": [
        "18px",
        {
          "lineHeight": "26px",
          "fontWeight": "600"
        }
      ],
      "dashboard-headline-md": [
        "20px",
        {
          "lineHeight": "28px",
          "letterSpacing": "-0.01em",
          "fontWeight": "600"
        }
      ],
      "dashboard-label-lg": [
        "14px",
        {
          "lineHeight": "20px",
          "fontWeight": "500"
        }
      ],
      "dashboard-body-sm": [
        "12px",
        {
          "lineHeight": "18px",
          "fontWeight": "400"
        }
      ],
      "dashboard-display-lg": [
        "36px",
        {
          "lineHeight": "44px",
          "letterSpacing": "-0.02em",
          "fontWeight": "700"
        }
      ],
      "dashboard-label-md": [
        "12px",
        {
          "lineHeight": "16px",
          "letterSpacing": "0.01em",
          "fontWeight": "500"
        }
      ],
      "dashboard-body-md": [
        "14px",
        {
          "lineHeight": "20px",
          "fontWeight": "400"
        }
      ],
      "dashboard-label-sm": [
        "11px",
        {
          "lineHeight": "14px",
          "letterSpacing": "0.03em",
          "fontWeight": "600"
        }
      ],
      "dashboard-headline-lg": [
        "24px",
        {
          "lineHeight": "32px",
          "letterSpacing": "-0.015em",
          "fontWeight": "600"
        }
      ]
    }
  } },
  plugins: [require("@tailwindcss/forms"), require("@tailwindcss/container-queries")],
};
