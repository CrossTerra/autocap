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
 * Sanitize field name - only allow safe characters, exclude PII patterns
 */
export function sanitizeFieldName(name: string | null | undefined): string | undefined {
  if (!name) return undefined;
  
  // Remove unsafe characters, keep only alphanumeric, underscore, hyphen
  const sanitized = name.replace(/[^a-zA-Z0-9_-]/g, '');
  
  if (!sanitized) return undefined;
  
  // Don't include if looks like PII
  const piiPatterns = /email|phone|ssn|password|credit|card|id|name|address|zip|postal/i;
  if (piiPatterns.test(sanitized)) {
    return undefined;
  }
  
  return sanitized;
}

/**
 * Sanitize class names - remove any that might contain PII
 */
export function sanitizeClassName(className: string | null | undefined): string | undefined {
  if (!className) return undefined;
  
  // Split by spaces and filter
  const classes = className.split(/\s+/).filter(cls => {
    // Remove empty strings
    if (!cls) return false;
    // Remove classes that might indicate PII
    const piiPatterns = /email|phone|ssn|password|credit|card|id|name|address|zip|postal/i;
    return !piiPatterns.test(cls);
  });
  
  return classes.length > 0 ? classes.join(' ') : undefined;
}

/**
 * Sanitize element ID
 */
export function sanitizeElementId(id: string | null | undefined): string | undefined {
  if (!id) return undefined;
  
  // Remove unsafe characters
  const sanitized = id.replace(/[^a-zA-Z0-9_-]/g, '');
  
  if (!sanitized) return undefined;
  
  // Don't include if looks like PII
  const piiPatterns = /email|phone|ssn|password|credit|card|id|name|address|zip|postal/i;
  if (piiPatterns.test(sanitized)) {
    return undefined;
  }
  
  return sanitized;
}

/**
 * Sanitize referrer URL
 */
export function sanitizeReferrer(referrer: string | null | undefined): string {
  if (!referrer) return '';
  return sanitizeUrl(referrer);
}

