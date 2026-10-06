// @ts-ignore - html2pdf.js ships no types
import html2pdf from 'html2pdf.js';

/**
 * PDF export helper.
 *
 * The html2canvas build bundled with html2pdf predates the modern CSS colour
 * syntaxes that Tailwind v4 emits — `oklch()`, `oklab()`, `color-mix()` and
 * `color(srgb ...)`. When it meets one it throws ("Attempting to parse an
 * unsupported color function"), which is what broke the itinerary "Export PDF".
 *
 * Tailwind v4 is doubly problematic: it defines its whole palette as
 * `--color-*` custom properties in `oklch(...)` on `:root`, and those inherit
 * onto every element — html2canvas walks them too. So we convert both the
 * standard colour properties AND the inherited `--color-*` custom properties to
 * plain rgb using a real OKLab→sRGB conversion (the browser's own parsers keep
 * colours in their original space, so we can't lean on them).
 */

const MODERN_COLOR = /oklch|oklab|color-mix|color\(/i;

const COLOR_PROPS = [
  'color',
  'backgroundColor',
  'borderTopColor',
  'borderRightColor',
  'borderBottomColor',
  'borderLeftColor',
  'outlineColor',
  'textDecorationColor',
  'fill',
  'stroke',
] as const;

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

/** Linear-light channel → gamma-encoded 0–255 sRGB. */
function toSrgb255(c: number): number {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(clamp01(v) * 255);
}

function oklabToRgb(L: number, a: number, b: number, alpha: number): string {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const r = toSrgb255(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  const g = toSrgb255(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  const bl = toSrgb255(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return alpha < 1 ? `rgba(${r}, ${g}, ${bl}, ${alpha})` : `rgb(${r}, ${g}, ${bl})`;
}

/** Parse a lightness/alpha token that may be a percentage. */
function num(token: string, pctScale = 1): number {
  return token.endsWith('%') ? (parseFloat(token) / 100) * pctScale : parseFloat(token);
}

/**
 * Converts a single modern CSS colour to rgb/rgba. Returns null for values that
 * are already html2canvas-safe (rgb/hex/hsl/named) so callers can skip them.
 */
function convertModernColor(value: string): string | null {
  let m: RegExpMatchArray | null;

  m = value.match(/oklch\(\s*([\d.]+%?)\s+([\d.]+%?)\s+(-?[\d.]+)(?:deg)?\s*(?:\/\s*([\d.]+%?))?\s*\)/i);
  if (m) {
    const L = num(m[1]);
    const C = num(m[2], 0.4); // 100% chroma == 0.4 per CSS spec
    const H = (parseFloat(m[3]) * Math.PI) / 180;
    const alpha = m[4] ? num(m[4]) : 1;
    return oklabToRgb(L, C * Math.cos(H), C * Math.sin(H), alpha);
  }

  m = value.match(/oklab\(\s*([\d.]+%?)\s+(-?[\d.]+%?)\s+(-?[\d.]+%?)\s*(?:\/\s*([\d.]+%?))?\s*\)/i);
  if (m) {
    return oklabToRgb(num(m[1]), num(m[2], 0.4), num(m[3], 0.4), m[4] ? num(m[4]) : 1);
  }

  m = value.match(/color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+%?))?\s*\)/i);
  if (m) {
    const r = Math.round(clamp01(parseFloat(m[1])) * 255);
    const g = Math.round(clamp01(parseFloat(m[2])) * 255);
    const b = Math.round(clamp01(parseFloat(m[3])) * 255);
    const alpha = m[4] ? num(m[4]) : 1;
    return alpha < 1 ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`;
  }

  // color-mix() and anything else: fall back to a neutral so parsing can't fail.
  if (MODERN_COLOR.test(value)) return '#1f2937';
  return null;
}

/** Rewrites modern computed colours on the subtree to html2canvas-safe rgb. */
export function sanitizeColorsForCanvas(root: HTMLElement): void {
  // 1) Tailwind's palette lives in `--color-*` custom properties on :root that
  //    inherit everywhere. Convert them once on the clone root; because they
  //    inherit, this fixes every `var(--color-*)` reference below too.
  const rootComputed = getComputedStyle(root);
  for (let i = 0; i < rootComputed.length; i++) {
    const prop = rootComputed[i];
    if (prop.startsWith('--')) {
      const val = rootComputed.getPropertyValue(prop);
      if (val && MODERN_COLOR.test(val)) {
        const converted = convertModernColor(val.trim());
        if (converted) root.style.setProperty(prop, converted);
      }
    }
  }

  // 2) Convert any remaining modern colours resolved on individual elements
  //    (e.g. opacity utilities that compile to color-mix()/oklab()).
  const elements = [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))];
  for (const el of elements) {
    const computed = getComputedStyle(el);
    for (const prop of COLOR_PROPS) {
      const val = computed[prop as any] as string;
      if (val && MODERN_COLOR.test(val)) {
        const converted = convertModernColor(val);
        if (converted) (el.style as any)[prop] = converted;
      }
    }
  }
}

/**
 * Renders the element with the given id to a saved PDF. The element may be
 * hidden (`display:none`) on screen — it is cloned, revealed off-screen,
 * colour-sanitised, rasterised, then removed.
 */
export async function exportElementToPdf(elementId: string, filename: string): Promise<void> {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error(`Printable element "#${elementId}" not found`);
  }

  const clone = element.cloneNode(true) as HTMLElement;
  clone.classList.remove('hidden', 'print:block');
  Object.assign(clone.style, {
    display: 'block',
    position: 'absolute',
    left: '-9999px',
    top: '0',
    width: '800px',
    background: '#ffffff',
    color: '#111111',
  });
  document.body.appendChild(clone);

  const opt: any = {
    margin: 0.5,
    filename,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      // html2canvas clones the WHOLE document into its own iframe, so the
      // Tailwind v4 oklch palette on :root (and the dark <body> colours) still
      // live there — outside our element. Sanitise that cloned document root,
      // which is the only place html2canvas actually reads colours from.
      onclone: (clonedDoc: Document) => {
        sanitizeColorsForCanvas(clonedDoc.documentElement);
      },
    },
    jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' },
  };

  try {
    await html2pdf().set(opt).from(clone).save();
  } finally {
    clone.remove();
  }
}
