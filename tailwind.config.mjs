// Preserve Wordly tokens while targeting browsers older than Tailwind 4 supports.
const config = {
  "content": [
    "./src/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  "theme": {
    "extend": {
      "colors": {
        "background": "rgb(var(--background-rgb) / <alpha-value>)",
        "surface": "rgb(var(--surface-rgb) / <alpha-value>)",
        "surface-control": "rgb(var(--surface-control-rgb) / <alpha-value>)",
        "surface-subtle": "rgb(var(--surface-subtle-rgb) / <alpha-value>)",
        "foreground": "rgb(var(--text-primary-rgb) / <alpha-value>)",
        "text-primary": "rgb(var(--text-primary-rgb) / <alpha-value>)",
        "text-secondary": "rgb(var(--text-secondary-rgb) / <alpha-value>)",
        "text-muted": "rgb(var(--text-muted-rgb) / <alpha-value>)",
        "muted": "rgb(var(--surface-subtle-rgb) / <alpha-value>)",
        "muted-foreground": "rgb(var(--text-muted-rgb) / <alpha-value>)",
        "border": "rgb(var(--border-rgb) / <alpha-value>)",
        "border-strong": "rgb(var(--border-strong-rgb) / <alpha-value>)",
        "primary": "rgb(var(--primary-rgb) / <alpha-value>)",
        "primary-subtle": "rgb(var(--primary-subtle-rgb) / <alpha-value>)",
        "success": "rgb(var(--success-rgb) / <alpha-value>)",
        "success-subtle": "rgb(var(--success-subtle-rgb) / <alpha-value>)",
        "danger": "rgb(var(--danger-rgb) / <alpha-value>)",
        "danger-subtle": "rgb(var(--danger-subtle-rgb) / <alpha-value>)",
        "warning": "rgb(var(--warning-rgb) / <alpha-value>)",
        "warning-subtle": "rgb(var(--warning-subtle-rgb) / <alpha-value>)",
        "vi": "rgb(var(--vi-rgb) / <alpha-value>)"
      },
      "fontSize": {
        "learning-target": [
          "2.25rem",
          {
            "lineHeight": "1.2"
          }
        ],
        "page-title": [
          "1.875rem",
          {
            "lineHeight": "1.2"
          }
        ],
        "dictionary-headword": [
          "2rem",
          {
            "lineHeight": "1.2"
          }
        ],
        "section-heading": [
          "1.25rem",
          {
            "lineHeight": "1.4"
          }
        ],
        "question": [
          "1.375rem",
          {
            "lineHeight": "1.4"
          }
        ],
        "body": [
          "1rem",
          {
            "lineHeight": "1.6"
          }
        ],
        "answer": [
          "1.125rem",
          {
            "lineHeight": "1.6"
          }
        ],
        "support": [
          "0.9375rem",
          {
            "lineHeight": "1.5"
          }
        ],
        "control": [
          "0.875rem",
          {
            "lineHeight": "1.4"
          }
        ],
        "metadata": [
          "0.8125rem",
          {
            "lineHeight": "1.4"
          }
        ]
      },
      "borderRadius": {
        "sm": "calc(var(--radius) - 4px)",
        "md": "calc(var(--radius) - 2px)",
        "lg": "var(--radius)"
      },
      "boxShadow": {
        "sm": "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)"
      }
    }
  },
  "plugins": []
};

export default config;

