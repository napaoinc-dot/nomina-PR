import html2canvas from 'html2canvas';

type Html2CanvasOptions = Parameters<typeof html2canvas>[1];

/**
 * Resolves oklch and oklab color functions (specifically introduced in Tailwind v4) 
 * to standard RGB/RGBA or hex colors using a canvas rendering context.
 * If the browser context fails to resolve natively, it falls back to a readable default hex color.
 */
export function resolveColorToRgb(colorStr: string): string {
  if (typeof colorStr !== 'string') return colorStr;
  if (!colorStr.includes('oklch') && !colorStr.includes('oklab')) {
    return colorStr;
  }

  // Matches either template: oklch(...) or oklab(...)
  const oklRegex = /(oklch|oklab)\([^)]+\)/gi;
  return colorStr.replace(oklRegex, (match) => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const ctx = canvas.getContext('2d');
      if (!ctx) return '#000000';
      
      ctx.fillStyle = match;
      const resolved = ctx.fillStyle;
      
      // If canvas engine resolved it to hex or standard rgb/rgba, return it
      if (resolved && !resolved.includes('oklch') && !resolved.includes('oklab')) {
        return resolved;
      }
      
      // Fallback manual resolution if canvas parsing is not fully supported for this format
      const isOklch = match.toLowerCase().startsWith('oklch');
      const prefix = isOklch ? 'oklch(' : 'oklab(';
      const parts = match.replace(new RegExp(prefix, 'i'), '').replace(')', '').split(/[\s/]+/);
      const L = parseFloat(parts[0]) || 0;
      
      // Keep colors high-contrast and readable
      return L > 0.5 ? '#ffffff' : '#1e293b';
    } catch {
      return '#000000';
    }
  });
}

/**
 * A safe wrapper around html2canvas that temporarily strips unsupported color functions
 * (specifically "oklab" and "oklch" introduced in Tailwind v4) from both the document's
 * stylesheets and computed styles. This prevents html2canvas's CSS parser from failing
 * with "Attempting to parse an unsupported color function" errors.
 */
export default async function safeHtml2canvas(
  element: HTMLElement,
  options?: Html2CanvasOptions
): Promise<HTMLCanvasElement> {
  // 1. Temporarily strip oklab/oklch from <style> tags and rewrite them as standard RGB/Hex
  const styles = Array.from(document.querySelectorAll('style'));
  const styleBackups: { element: HTMLStyleElement; originalText: string }[] = [];

  for (const style of styles) {
    const text = style.textContent || '';
    if (text.includes('oklab') || text.includes('oklch')) {
      styleBackups.push({ element: style, originalText: text });
      
      // Replace with standard color format using our beautiful resolver
      style.textContent = resolveColorToRgb(text);
    }
  }

  // 2. Temporarily patch window.getComputedStyle with a secure Proxy helper
  const originalGetComputedStyle = window.getComputedStyle;

  window.getComputedStyle = function (elt: Element, pseudoElt?: string | null): CSSStyleDeclaration {
    const originalStyle = originalGetComputedStyle(elt, pseudoElt);
    
    return new Proxy(originalStyle, {
      get(target, prop) {
        // Safe check for getter property values
        if (prop === 'getPropertyValue') {
          return (propertyName: string) => {
            const val = target.getPropertyValue(propertyName);
            return resolveColorToRgb(val);
          };
        }

        // Avoid proxy invariant violations for non-configurable non-writable properties
        const desc = Object.getOwnPropertyDescriptor(target, prop);
        if (desc && desc.configurable === false && desc.writable === false) {
          return target[prop as any];
        }

        try {
          const val = target[prop as any];
          if (typeof val === 'string') {
            return resolveColorToRgb(val);
          }
          if (typeof val === 'function') {
            return (val as any).bind(target);
          }
          return val;
        } catch {
          return undefined;
        }
      }
    }) as unknown as CSSStyleDeclaration;
  };

  try {
    // 3. Execution under safety sandbox
    return await html2canvas(element, options);
  } finally {
    // 4. Restoration of style tag text contents
    for (const backup of styleBackups) {
      backup.element.textContent = backup.originalText;
    }
    
    // 5. Restoration of native getComputedStyle
    window.getComputedStyle = originalGetComputedStyle;
  }
}
