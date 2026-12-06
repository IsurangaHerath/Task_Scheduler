import { useEffect, useState } from 'react';

// Resolve a design token (CSS variable holding "R G B") to an rgb() string.
// Needed where a real colour value is required (SVG attributes in charts, canvas/PDF export).
export const getThemeColor = (token, alpha = 1) => {
    if (typeof window === 'undefined') return 'rgb(0 0 0)';
    const value = getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim();
    if (!value) return 'rgb(0 0 0)';
    return alpha === 1 ? `rgb(${value})` : `rgb(${value} / ${alpha})`;
};

const readChartColors = () => ({
    due: getThemeColor('chart-1'),
    completed: getThemeColor('chart-2'),
    missed: getThemeColor('danger'),
    grid: getThemeColor('border'),
    axis: getThemeColor('text-muted'),
    text: getThemeColor('text'),
    surface: getThemeColor('surface'),
    border: getThemeColor('border'),
    background: getThemeColor('bg'),
});

// Chart colours that follow the active theme. Watches the <html> class (where the
// `dark` class is toggled), so colours update right after the theme switches.
export const useChartColors = () => {
    const [colors, setColors] = useState(readChartColors);

    useEffect(() => {
        const observer = new MutationObserver(() => setColors(readChartColors()));
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        setColors(readChartColors());
        return () => observer.disconnect();
    }, []);

    return colors;
};
