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
  
  // Analytics metadata (optional)
  environment?: string; // dev|staging|prod
  app_version?: string; // semver string
  trace_id?: string; // for backend correlation
  request_id?: string; // for backend correlation
  sampling_rate?: number; // if sampling is implemented
}

export type EventType = 'click' | 'input' | 'page_load' | 'page_exit' | 'session_start';

export interface EventPayload {
  // Event identification
  event_id: string; // UUID
  event_type: EventType;
  
  // Session
  session_id: string;
  session_start_ts: number; // milliseconds
  ts: number; // event timestamp in milliseconds
  ts_iso: string; // ISO 8601 string for human readability
  elapsed_ms: number; // milliseconds since session start
  
  // Location (normalized)
  url_host: string; // e.g., "localhost:3000"
  url_path: string; // e.g., "/products"
  url?: string; // optional raw URL (not for grouping)
  referrer_host: string; // empty if no referrer
  referrer_path?: string; // optional
  prev_url_path?: string; // for SPA navigation
  page_title: string;
  page_id?: string; // stable page identity derived from path
  
  // Session metadata
  is_new_session?: boolean; // True if this is the first page load of a new session
  
  // Element dimensions (promoted from data for click/input events)
  element_tag?: string; // tagName for click/input elements
  element_id?: string; // id for click/input elements
  element_class?: string; // className for click/input elements
  element_name?: string; // name attribute for click/input elements
  element_text_len?: number; // textLength for click elements
  
  // Input-specific dimensions
  input_type?: string; // for input events
  field_name?: string; // for input events
  input_length?: number; // for input events
  
  // Browser metadata (minimal on regular events, full on session_start)
  ua_hash?: string; // hash of userAgent for joins
  viewport_w?: number;
  viewport_h?: number;
  timezone?: string;
  ua_browser?: string; // parsed browser name (optional)
  ua_os?: string; // parsed OS (optional)
  ua_device?: string; // parsed device (optional)
  
  // Full browser metadata (only on session_start event)
  browser?: {
    userAgent: string;
    viewport: { width: number; height: number };
    language: string;
    timezone: string;
  };
  
  // Event-specific data (rare/extras only)
  data: {
    // Click events - coordinates and link/button metadata
    coordinates?: { x: number; y: number };
    link_url?: string; // URL of clicked link (sanitized)
    link_text?: string; // Text content of clicked link (limited length)
    button_text?: string; // Text content of clicked button (limited length)
    
    // Page events
    load_time?: number;
    
    // Exit events
    last_interaction?: string;
    time_on_page?: number;
    exit_element?: {
      tagName: string;
      id?: string;
      className?: string;
    };
  };
  
  // Analytics metadata from config
  environment?: string;
  app_version?: string;
  trace_id?: string;
  request_id?: string;
  sampling_rate?: number;
}

export type StorageType = 'sessionStorage' | 'memory' | 'none';

export interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
}

