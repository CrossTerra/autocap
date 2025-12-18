/**
 * Data sanitization utilities to prevent PII collection
 */

/**
 * Sanitize URL by removing query parameters (may contain PII)
 */
export function sanitizeUrl(url: string): string {
  if (!url) return '';
  
  try {
    // Try to parse as URL
    if (typeof URL !== 'undefined') {
      const urlObj = new URL(url);
      // Return only origin + pathname, no query or hash
      return urlObj.origin + urlObj.pathname;
    }
  } catch (_error) {
    // Fallback: remove query string and hash manually
    return url.split('?')[0].split('#')[0];
  }
  
  // Final fallback
  return url.split('?')[0].split('#')[0];
}

/**
 * Sanitize field name - only allow safe characters (no PII filtering needed since we never send values)
 */
export function sanitizeFieldName(name: string | null | undefined): string | undefined {
  if (!name) return undefined;
  
  // Remove unsafe characters, keep only alphanumeric, underscore, hyphen
  const sanitized = name.replace(/[^a-zA-Z0-9_-]/g, '');
  
  return sanitized || undefined;
}

/**
 * Sanitize class names - keep all classes (no PII filtering needed since we never send values)
 */
export function sanitizeClassName(className: string | null | undefined): string | undefined {
  if (!className) return undefined;
  
  // Remove unsafe characters, keep alphanumeric, spaces, underscore, hyphen
  const sanitized = className.replace(/[^a-zA-Z0-9\s_-]/g, '');
  
  return sanitized.trim() || undefined;
}

/**
 * Sanitize element ID - only allow safe characters (no PII filtering needed since we never send values)
 */
export function sanitizeElementId(id: string | null | undefined): string | undefined {
  if (!id) return undefined;
  
  // Remove unsafe characters, keep only alphanumeric, underscore, hyphen
  const sanitized = id.replace(/[^a-zA-Z0-9_-]/g, '');
  
  return sanitized || undefined;
}

/**
 * Sanitize referrer URL
 */
export function sanitizeReferrer(referrer: string | null | undefined): string {
  if (!referrer) return '';
  return sanitizeUrl(referrer);
}

/**
 * Sanitize element name attribute - only allow safe characters (no PII filtering needed since we never send values)
 */
export function sanitizeElementName(name: string | null | undefined): string | undefined {
  if (!name) return undefined;
  
  // Remove unsafe characters, keep only alphanumeric, underscore, hyphen
  const sanitized = name.replace(/[^a-zA-Z0-9_-]/g, '');
  
  return sanitized || undefined;
}

/**
 * Parse URL into host and path components
 */
export interface ParsedUrl {
  host: string;
  path: string;
  raw?: string; // optional raw URL
}

export function parseUrl(url: string): ParsedUrl {
  if (!url) {
    return { host: '', path: '' };
  }
  
  try {
    if (typeof URL !== 'undefined') {
      const urlObj = new URL(url);
      return {
        host: urlObj.host || '',
        path: urlObj.pathname || '/',
        raw: url
      };
    }
  } catch (_error) {
    // Fallback parsing
  }
  
  // Fallback: manual parsing
  try {
    // Try to extract host and path manually
    const match = url.match(/^(https?:\/\/[^\/]+)(\/.*)?$/);
    if (match) {
      const host = match[1].replace(/^https?:\/\//, '');
      const path = match[2] || '/';
      return { host, path, raw: url };
    }
  } catch (_error) {
    // Ignore
  }
  
  // Final fallback: treat entire string as path
  return { host: '', path: url.startsWith('/') ? url : '/' + url, raw: url };
}

/**
 * Parse referrer URL into host and path components
 */
export function parseReferrer(referrer: string | null | undefined): { host: string; path?: string } {
  if (!referrer) {
    return { host: '' };
  }
  
  const parsed = parseUrl(referrer);
  return {
    host: parsed.host,
    path: parsed.path !== '/' ? parsed.path : undefined
  };
}

/**
 * Derive stable page ID from URL path
 * Examples:
 *   "/products" -> "products"
 *   "/" -> "home"
 *   "/products/123" -> "products" (strip IDs)
 *   "/products/123/details" -> "products" (take first segment)
 */
export function derivePageId(urlPath: string): string {
  if (!urlPath || urlPath === '/') {
    return 'home';
  }
  
  // Remove leading/trailing slashes and split
  const segments = urlPath.replace(/^\/+|\/+$/g, '').split('/').filter(s => s.length > 0);
  
  if (segments.length === 0) {
    return 'home';
  }
  
  // Take first segment, remove common ID patterns (UUIDs, numbers, etc.)
  let firstSegment = segments[0];
  
  // Remove common ID patterns: UUIDs, long numbers, etc.
  // Keep it simple: if it looks like an ID (all digits or UUID-like), skip to next segment
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(firstSegment) ||
      /^\d+$/.test(firstSegment)) {
    // Looks like an ID, try next segment
    if (segments.length > 1) {
      firstSegment = segments[1];
    }
  }
  
  return firstSegment || 'home';
}

