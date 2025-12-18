/**
 * Browser compatibility polyfills and feature detection
 */

/**
 * Polyfill for Element.matches() for older browsers
 */
export function polyfillMatches(): void {
  if (!Element.prototype.matches) {
    Element.prototype.matches = 
      (Element.prototype as unknown as Record<string, unknown>).msMatchesSelector as ((selector: string) => boolean) ||
      (Element.prototype as unknown as Record<string, unknown>).webkitMatchesSelector as ((selector: string) => boolean) ||
      function(this: Element, selector: string): boolean {
        const doc = this.ownerDocument || (typeof document !== 'undefined' ? document : null);
        if (!doc) return false;
        const matches = doc.querySelectorAll(selector);
        let i = matches.length;
        while (--i >= 0 && matches.item(i) !== this) {}
        return i > -1;
      };
  }
}

/**
 * Get scroll X position with fallback
 */
export function getScrollX(): number {
  if (typeof window === 'undefined') return 0;
  return window.scrollX || window.pageXOffset || 0;
}

/**
 * Get scroll Y position with fallback
 */
export function getScrollY(): number {
  if (typeof window === 'undefined') return 0;
  return window.scrollY || window.pageYOffset || 0;
}

/**
 * Check if localStorage is available
 */
export function isLocalStorageAvailable(): boolean {
  if (typeof window === 'undefined' || typeof Storage === 'undefined') {
    return false;
  }
  
  try {
    const test = '__localStorage_test__';
    window.localStorage.setItem(test, test);
    window.localStorage.removeItem(test);
    return true;
  } catch (_error) {
    return false;
  }
}

/**
 * Check if sessionStorage is available
 */
export function isSessionStorageAvailable(): boolean {
  if (typeof window === 'undefined' || typeof Storage === 'undefined') {
    return false;
  }
  
  try {
    const test = '__sessionStorage_test__';
    window.sessionStorage.setItem(test, test);
    window.sessionStorage.removeItem(test);
    return true;
  } catch (_error) {
    return false;
  }
}

/**
 * Check if touch events are supported
 */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || 
         (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
         false;
}

/**
 * Initialize polyfills if enabled
 */
export function initializePolyfills(enable = false): void {
  if (!enable) return;
  
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    polyfillMatches();
  }
}

