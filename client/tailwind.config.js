/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    darkMode: 'class',
    theme: {
        extend: {
            // All colours come from CSS variables defined in src/index.css (:root = light,
            // html.dark = dark), so every utility adapts to the theme automatically.
            colors: {
                primary: {
                    light: 'rgb(var(--primary-soft) / <alpha-value>)',
                    DEFAULT: 'rgb(var(--primary) / <alpha-value>)',
                    dark: 'rgb(var(--primary-solid) / <alpha-value>)',
                    hover: 'rgb(var(--primary-hover) / <alpha-value>)',
                    foreground: 'rgb(var(--primary-foreground) / <alpha-value>)',
                },
                border: {
                    DEFAULT: 'rgb(var(--border) / <alpha-value>)',
                    light: 'rgb(var(--border-light) / <alpha-value>)',
                },
                background: {
                    main: 'rgb(var(--bg) / <alpha-value>)',
                    card: 'rgb(var(--surface) / <alpha-value>)',
                    muted: 'rgb(var(--surface-muted) / <alpha-value>)',
                    sidebar: 'rgb(var(--sidebar) / <alpha-value>)',
                },
                text: {
                    primary: 'rgb(var(--text) / <alpha-value>)',
                    secondary: 'rgb(var(--text-secondary) / <alpha-value>)',
                    muted: 'rgb(var(--text-muted) / <alpha-value>)',
                },
                priority: {
                    low: 'rgb(var(--priority-low) / <alpha-value>)',
                    medium: 'rgb(var(--priority-medium) / <alpha-value>)',
                    high: 'rgb(var(--priority-high) / <alpha-value>)',
                },
                status: {
                    success: 'rgb(var(--success) / <alpha-value>)',
                    warning: 'rgb(var(--warning) / <alpha-value>)',
                    error: 'rgb(var(--danger) / <alpha-value>)',
                    info: 'rgb(var(--info) / <alpha-value>)',
                },
            },
            fontFamily: {
                sans: ['Inter', 'Poppins', 'system-ui', 'sans-serif'],
            },
            boxShadow: {
                'soft': '0 2px 15px -3px rgb(var(--shadow) / 0.25), 0 10px 20px -2px rgb(var(--shadow) / 0.15)',
                'card': '0 4px 6px -1px rgb(var(--shadow) / 0.10), 0 2px 4px -1px rgb(var(--shadow) / 0.06)',
                'hover': '0 10px 25px -5px rgb(var(--shadow) / 0.25), 0 8px 10px -6px rgb(var(--shadow) / 0.15)',
            },
            borderRadius: {
                'xl': '12px',
                '2xl': '16px',
            },
            animation: {
                'fade-in': 'fadeIn 0.3s ease-in-out',
                'slide-up': 'slideUp 0.3s ease-out',
                'slide-down': 'slideDown 0.3s ease-out',
                'scale-in': 'scaleIn 0.2s ease-out',
            },
            keyframes: {
                fadeIn: {
                    '0%': { opacity: '0' },
                    '100%': { opacity: '1' },
                },
                slideUp: {
                    '0%': { transform: 'translateY(10px)', opacity: '0' },
                    '100%': { transform: 'translateY(0)', opacity: '1' },
                },
                slideDown: {
                    '0%': { transform: 'translateY(-10px)', opacity: '0' },
                    '100%': { transform: 'translateY(0)', opacity: '1' },
                },
                scaleIn: {
                    '0%': { transform: 'scale(0.95)', opacity: '0' },
                    '100%': { transform: 'scale(1)', opacity: '1' },
                },
            },
        },
    },
    plugins: [],
}
