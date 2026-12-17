import type { ScriptableContext } from 'chart.js';

/** Reads the live glass tokens so charts follow the light/dark theme. */
export function chartTheme() {
  const styles = typeof window === 'undefined' ? null : getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => styles?.getPropertyValue(name).trim() || fallback;
  return {
    text: read('--color-text-muted', '#6B7280'),
    grid: read('--color-chart-grid', 'rgba(0,0,0,0.06)'),
    surface: read('--color-bg', '#ffffff'),
    font: { family: 'Cairo', size: 11 },
  };
}

/** Legacy palette from the old design, mapped to the glass palette. */
const PALETTE: Record<string, string> = {
  '#378add': '#8b7cf6',
  '#367bce': '#8b7cf6',
  '#1d9e75': '#34d399',
  '#e24b4a': '#f87171',
  '#ef9f27': '#f5b54a',
  '#7f77dd': '#a78bfa',
};

export function glassColor(color: string | undefined, fallback = '#8b7cf6'): string {
  if (!color) return fallback;
  return PALETTE[color.toLowerCase()] ?? color;
}

function withAlpha(hex: string, alpha: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return hex;
  const n = parseInt(match[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Vertical (or horizontal) fade from the solid colour, like the reference's bars. */
export function barGradient(color: string, horizontal = false) {
  return (context: ScriptableContext<'bar'>) => {
    const { chart } = context;
    const area = chart.chartArea;
    if (!area) return color;
    const gradient = horizontal
      ? chart.ctx.createLinearGradient(area.right, 0, area.left, 0)
      : chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
    gradient.addColorStop(0, withAlpha(color, 0.95));
    gradient.addColorStop(1, withAlpha(color, 0.45));
    return gradient;
  };
}

/** Soft area fill under a line that fades to transparent. */
export function areaGradient(color: string) {
  return (context: ScriptableContext<'line'>) => {
    const { chart } = context;
    const area = chart.chartArea;
    if (!area) return withAlpha(color, 0.12);
    const gradient = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
    gradient.addColorStop(0, withAlpha(color, 0.32));
    gradient.addColorStop(1, withAlpha(color, 0));
    return gradient;
  };
}
