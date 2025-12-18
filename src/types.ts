/**
 * Type definitions for AutoCap event tracking library
 */

export interface TrackerConfig {
  // Session
  sessionStorage?: 'sessionStorage' | 'memory' | 'none';
  sessionTimeout?: number; // milliseconds
  
  // Events
  trackClicks?: boolean;
  trackInputs?: boolean;
  
  // Throttling
  inputThrottle?: number; // milliseconds
  clickThrottle?: number; // milliseconds
  
  // Privacy
  sanitizeUrls?: boolean;
  excludeQueryParams?: boolean;
  safelist?: string[]; // CSS selectors to exclude
  
  // Data
  maxEventsInMemory?: number;
  flushInterval?: number; // milliseconds
  endpoint?: string; // Server endpoint for sending events
  
  // Compatibility
  enablePolyfills?: boolean;
}

export interface EventPayload {
  // Session
  sessionId: string;
  sessionStartTime: number;
  eventTimestamp: number;
  timeSinceSessionStart: number;
  
  // Event
  eventType: 'click' | 'input' | 'page_load' | 'page_exit';
  
  // Location
  url: string; // Sanitized
  referrer: string; // Sanitized
  pageTitle: string;
  
  // Event-specific data
  data: {
    // Click events
    clickElement?: {
      tagName: string;
      id?: string; // Sanitized
      className?: string; // Sanitized
      name?: string; // Sanitized (name attribute)
      textLength?: number; // Not content
      coordinates?: { x: number; y: number };
      linkUrl?: string; // URL of clicked link (sanitized)
      linkText?: string; // Text content of clicked link (limited length)
      buttonText?: string; // Text content of clicked button (limited length)
    };
    
    // Input events
    inputElement?: {
      tagName: string;
      id?: string; // Sanitized
      className?: string; // Sanitized
      name?: string; // Sanitized (name attribute)
      inputType?: string;
      inputLength?: number;
      fieldName?: string; // Sanitized (from name or id)
    };
    
    // Page events
    loadTime?: number;
    previousUrl?: string; // For SPA
    isNewSession?: boolean; // True if this is the first page load of a new session
    
    // Exit events
    lastInteraction?: string;
    timeOnPage?: number;
    exitElement?: {
      tagName: string;
      id?: string;
      className?: string;
    };
  };
  
  // Browser metadata (non-PII)
  browser: {
    userAgent: string;
    viewport: { width: number; height: number };
    language: string;
    timezone: string;
  };
}

export type StorageType = 'sessionStorage' | 'memory' | 'none';

export interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
}

