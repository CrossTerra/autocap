/**
 * Browser metadata collection (non-PII)
 */

export interface BrowserMetadata {
  userAgent: string;
  viewport: { width: number; height: number };
  language: string;
  timezone: string;
}

/**
 * Get browser metadata (non-PII)
 */
export function getBrowserMetadata(): BrowserMetadata {
  if (typeof window === 'undefined') {
    return {
      userAgent: '',
      viewport: { width: 0, height: 0 },
      language: '',
      timezone: ''
    };
  }

  return {
    userAgent: navigator.userAgent || '',
    viewport: {
      width: window.innerWidth || 0,
      height: window.innerHeight || 0
    },
    language: navigator.language || '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 
              String(new Date().getTimezoneOffset())
  };
}

/**
 * Hash user agent string for grouping/joins
 * Uses a simple hash function (djb2-like) for consistency
 * In production, you might want to use crypto.subtle.digest for SHA-256
 */
export function hashUserAgent(userAgent: string): string {
  if (!userAgent) return '';
  
  // Simple hash function (djb2 variant)
  let hash = 5381;
  for (let i = 0; i < userAgent.length; i++) {
    hash = ((hash << 5) + hash) + userAgent.charCodeAt(i);
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  // Return as hex string
  return 'xxh3:' + Math.abs(hash).toString(16);
}

/**
 * Generate UUID v4
 */
export function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

