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
  
  // Click event fields (flattened)
  click_x?: number; // click X coordinate
  click_y?: number; // click Y coordinate
  link_url?: string; // URL of clicked link (sanitized)
  link_text?: string; // Text content of clicked link (limited length)
  button_text?: string; // Text content of clicked button (limited length)
  
  // Page event fields (flattened)
  load_time?: number; // page load time in milliseconds
  
  // Exit event fields (flattened)
  last_interaction?: string; // type of last interaction before exit
  time_on_page?: number; // milliseconds spent on page
  exit_element_tag?: string; // tagName of exit element
  exit_element_id?: string; // id of exit element
  exit_element_class?: string; // className of exit element
  
  // Browser metadata (minimal on regular events, full on session_start)
  ua_hash?: string; // hash of userAgent for joins
  ua_full?: string; // full userAgent string (only on session_start event)
  viewport_w?: number;
  viewport_h?: number;
  timezone?: string;
  language?: string; // browser language (only on session_start event)
  ua_browser?: string; // parsed browser name (optional)
  ua_os?: string; // parsed OS (optional)
  ua_device?: string; // parsed device (optional)
  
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

