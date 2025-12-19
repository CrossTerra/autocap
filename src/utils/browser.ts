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
 * Generic string hashing function (fast, non-cryptographic)
 * Uses djb2 variant - suitable for grouping/joins, not for security
 * @param input - String to hash
 * @returns Hash string prefixed with 'xxh3:' or empty string if input is empty
 */
export function hashString(input: string): string {
  if (!input) return '';
  
  // Simple hash function (djb2 variant)
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash) + input.charCodeAt(i);
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  // Return as hex string
  return 'xxh3:' + Math.abs(hash).toString(16);
}

/**
 * Generic secure string hashing function (SHA-256)
 * Use for PII like IP addresses where cryptographic security is important
 * @param input - String to hash
 * @returns Promise that resolves to hash string prefixed with 'sha256:' or 'unknown' if input is empty
 */
export async function hashStringSecure(input: string): Promise<string> {
  if (!input || input === 'unknown') {
    return 'unknown';
  }

  try {
    // Use Web Crypto API for hashing (available in browsers and modern Node/Edge runtimes)
    const encoder = new TextEncoder();
    const data = encoder.encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    // Return first 16 chars for readability
    return `sha256:${hashHex.substring(0, 16)}`;
  } catch (error) {
    // Fallback to fast hash if crypto is unavailable
    return hashString(input);
  }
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

