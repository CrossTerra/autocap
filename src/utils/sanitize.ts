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

