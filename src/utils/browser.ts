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

