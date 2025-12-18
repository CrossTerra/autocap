/**
 * AutoCap - Privacy-compliant event tracking library
 * Focused on exit point analysis with high-granularity input/click tracking
 */

import { TrackerConfig, EventPayload, EventType } from './types';
import { SessionManager } from './session';
import { ClickTracker } from './events/click';
import { InputTracker } from './events/input';
import { PageTracker } from './events/page';
import { ExitTracker } from './events/exit';
import { getBrowserMetadata, hashUserAgent, generateUUID } from './utils/browser';
import { sanitizeUrl, sanitizeReferrer, parseUrl, parseReferrer, derivePageId } from './utils/sanitize';
import { initializePolyfills } from './compat/polyfills';

const DEFAULT_CONFIG: Required<Omit<TrackerConfig, 'endpoint' | 'environment' | 'app_version' | 'trace_id' | 'request_id' | 'sampling_rate'>> & { 
  endpoint?: string;
  environment?: string;
  app_version?: string;
  trace_id?: string;
  request_id?: string;
  sampling_rate?: number;
} = {
  sessionStorage: 'sessionStorage',
  sessionTimeout: 30 * 60 * 1000, // 30 minutes
  trackClicks: true,
  trackInputs: true,
  inputThrottle: 500, // ms - debounce delay (wait until user stops typing)
  clickThrottle: 0, // no throttle by default
  sanitizeUrls: true,
  excludeQueryParams: true,
  maxEventsInMemory: 100,
  flushInterval: 5000, // 5 seconds
  enablePolyfills: true
};

export class Tracker {
  private config: TrackerConfig & typeof DEFAULT_CONFIG;
  private session: SessionManager;
  private clickTracker: ClickTracker;
  private inputTracker: InputTracker;
  private pageTracker: PageTracker;
  private exitTracker: ExitTracker;
  private eventQueue: EventPayload[] = [];
  private flushTimer: ReturnType<typeof setInterval> | null = null;

  constructor(config: TrackerConfig = {}) {
    // Merge with defaults
    this.config = { ...DEFAULT_CONFIG, ...config };

    // Initialize polyfills
    if (typeof window !== 'undefined') {
      initializePolyfills(this.config.enablePolyfills);
    }

    // Initialize session
    this.session = new SessionManager(this.config.sessionStorage);

    // Initialize event trackers
    this.clickTracker = new ClickTracker({
      enabled: this.config.trackClicks,
      throttle: this.config.clickThrottle,
      onEvent: (payload) => this.handleEvent(payload)
    });

    this.inputTracker = new InputTracker({
      enabled: this.config.trackInputs,
      throttle: this.config.inputThrottle,
      onEvent: (payload) => this.handleEvent(payload)
    });

    this.pageTracker = new PageTracker({
      enabled: true, // Always track page loads
      sanitizeUrls: this.config.sanitizeUrls,
      excludeQueryParams: this.config.excludeQueryParams,
      onEvent: (payload) => this.handleEvent(payload)
    });

    this.exitTracker = new ExitTracker({
      enabled: true, // Always track exits
      onEvent: (payload) => this.handleEvent(payload)
    });
  }

  /**
   * Update session activity and track interactions for exit detection
   */
  private updateSessionActivity(partial: Partial<EventPayload>): void {
    if (partial.event_type === 'click' || partial.event_type === 'input') {
      this.session.updateLastActivity();
      // Track interaction for exit detection
      if (partial.element_tag) {
        this.exitTracker.trackInteraction(partial.event_type);
      }
    }
  }

  /**
   * Handle page_load specific logic (session_start event emission)
   */
  private handlePageLoadData(partial: Partial<EventPayload>): void {
    if (partial.event_type === 'page_load') {
      const isNewSession = this.session.getIsNewSession();
      // Emit session_start event on first page_load if this is a new session
      if (isNewSession) {
        this.session.markSessionAsEstablished();
        // Emit session_start event with full browser metadata
        // Emit synchronously so it's queued before the page_load event
        this.emitSessionStartEvent();
      }
    }
  }

  /**
   * Emit session_start event with full browser metadata
   */
  private emitSessionStartEvent(): void {
    const now = Date.now();
    const sessionStart = this.session.getSessionStartTime();
    const browserMetadata = getBrowserMetadata();
    
    const url = this.getCurrentUrl();
    const urlParsed = parseUrl(url);
    const referrer = this.getReferrer();
    const referrerParsed = parseReferrer(referrer);
    
    const sessionStartPayload: EventPayload = {
      event_id: generateUUID(),
      event_type: 'session_start',
      session_id: this.session.getSessionId(),
      session_start_ts: sessionStart,
      ts: now,
      ts_iso: new Date(now).toISOString(),
      elapsed_ms: 0,
      url_host: urlParsed.host,
      url_path: urlParsed.path,
      url: urlParsed.raw,
      referrer_host: referrerParsed.host,
      referrer_path: referrerParsed.path,
      page_title: this.getPageTitle(),
      page_id: derivePageId(urlParsed.path),
      ua_full: browserMetadata.userAgent,
      viewport_w: browserMetadata.viewport.width,
      viewport_h: browserMetadata.viewport.height,
      timezone: browserMetadata.timezone,
      language: browserMetadata.language,
      ...this.getAnalyticsFields()
    };

    this.handleEvent(sessionStartPayload);
  }

  /**
   * Get analytics fields from config
   */
  private getAnalyticsFields(): Partial<EventPayload> {
    const fields: Partial<EventPayload> = {};
    if (this.config.environment) fields.environment = this.config.environment;
    if (this.config.app_version) fields.app_version = this.config.app_version;
    if (this.config.trace_id) fields.trace_id = this.config.trace_id;
    if (this.config.request_id) fields.request_id = this.config.request_id;
    if (this.config.sampling_rate !== undefined) fields.sampling_rate = this.config.sampling_rate;
    return fields;
  }

  /**
   * Add element and input fields from partial to payload
   */
  private addElementAndInputFields(payload: EventPayload, partial: Partial<EventPayload>): void {
    if (partial.element_tag) payload.element_tag = partial.element_tag;
    if (partial.element_id) payload.element_id = partial.element_id;
    if (partial.element_class) payload.element_class = partial.element_class;
    if (partial.element_name) payload.element_name = partial.element_name;
    if (partial.element_text_len !== undefined) payload.element_text_len = partial.element_text_len;
    if (partial.input_type) payload.input_type = partial.input_type;
    if (partial.field_name) payload.field_name = partial.field_name;
    if (partial.input_length !== undefined) payload.input_length = partial.input_length;
  }

  /**
   * Add click event fields from partial to payload
   */
  private addClickFields(payload: EventPayload, partial: Partial<EventPayload>): void {
    if (partial.click_x !== undefined) payload.click_x = partial.click_x;
    if (partial.click_y !== undefined) payload.click_y = partial.click_y;
    if (partial.link_url) payload.link_url = partial.link_url;
    if (partial.link_text) payload.link_text = partial.link_text;
    if (partial.button_text) payload.button_text = partial.button_text;
  }

  /**
   * Add page and exit event fields from partial to payload
   */
  private addPageAndExitFields(payload: EventPayload, partial: Partial<EventPayload>): void {
    if (partial.load_time !== undefined) payload.load_time = partial.load_time;
    if (partial.last_interaction) payload.last_interaction = partial.last_interaction;
    if (partial.time_on_page !== undefined) payload.time_on_page = partial.time_on_page;
    if (partial.exit_element_tag) payload.exit_element_tag = partial.exit_element_tag;
    if (partial.exit_element_id) payload.exit_element_id = partial.exit_element_id;
    if (partial.exit_element_class) payload.exit_element_class = partial.exit_element_class;
  }

  /**
   * Add click, page, and exit fields from partial to payload
   */
  private addEventSpecificFields(payload: EventPayload, partial: Partial<EventPayload>): void {
    this.addClickFields(payload, partial);
    this.addPageAndExitFields(payload, partial);
  }

  /**
   * Add promoted element fields from partial to payload
   */
  private addElementFields(payload: EventPayload, partial: Partial<EventPayload>): void {
    this.addElementAndInputFields(payload, partial);
    this.addEventSpecificFields(payload, partial);
  }

  /**
   * Add minimal browser metadata to payload (not for session_start events)
   */
  private addBrowserMetadata(payload: EventPayload, eventType: EventType | undefined): void {
    if (eventType === 'session_start') return;
    const browserMetadata = getBrowserMetadata();
    payload.ua_hash = hashUserAgent(browserMetadata.userAgent);
    payload.viewport_w = browserMetadata.viewport.width;
    payload.viewport_h = browserMetadata.viewport.height;
    payload.timezone = browserMetadata.timezone;
  }

  /**
   * Complete event payload with session and browser metadata
   */
  private completePayload(partial: Partial<EventPayload>): EventPayload {
    const now = Date.now();
    const sessionStart = this.session.getSessionStartTime();
    
    this.updateSessionActivity(partial);
    this.handlePageLoadData(partial);

    // Parse URLs first for required fields
    const url = partial.url || this.getCurrentUrl();
    const urlParsed = parseUrl(url);
    const referrerParsed = parseReferrer(this.getReferrer());

    const payload: EventPayload = {
      event_id: generateUUID(),
      event_type: partial.event_type || 'click',
      session_id: this.session.getSessionId(),
      session_start_ts: sessionStart,
      ts: now,
      ts_iso: new Date(now).toISOString(),
      elapsed_ms: now - sessionStart,
      url_host: urlParsed.host,
      url_path: urlParsed.path,
      referrer_host: referrerParsed.host,
      page_title: partial.page_title || this.getPageTitle(),
      page_id: derivePageId(urlParsed.path),
      ...this.getAnalyticsFields()
    };

    // Add optional URL fields
    if (urlParsed.raw) payload.url = urlParsed.raw;
    if (referrerParsed.path) payload.referrer_path = referrerParsed.path;
    if (partial.prev_url_path) {
      payload.prev_url_path = parseUrl(partial.prev_url_path).path;
    }

    this.addElementFields(payload, partial);
    this.addBrowserMetadata(payload, partial.event_type);

    return payload;
  }

  /**
   * Get current URL
   */
  private getCurrentUrl(): string {
    if (typeof window === 'undefined') return '';
    const url = window.location.href;
    return this.config.sanitizeUrls ? sanitizeUrl(url) : url;
  }

  /**
   * Get referrer
   */
  private getReferrer(): string {
    if (typeof document === 'undefined') return '';
    const referrer = document.referrer || '';
    return this.config.sanitizeUrls ? sanitizeReferrer(referrer) : referrer;
  }

  /**
   * Get page title
   */
  private getPageTitle(): string {
    if (typeof document === 'undefined') return '';
    return document.title || '';
  }

  /**
   * Handle event - complete payload and queue/store
   */
  private handleEvent(partial: Partial<EventPayload>): void {
    // Check if payload is already complete (e.g., session_start from emitSessionStartEvent)
    // A complete payload has event_id, session_id, and for session_start events, the ua_full field
    const isComplete = partial.event_id && 
                       partial.session_id && 
                       (partial.event_type !== 'session_start' || partial.ua_full !== undefined);
    
    const payload = isComplete ? (partial as EventPayload) : this.completePayload(partial);

    // Add to queue
    this.eventQueue.push(payload);

    // Enforce max events limit
    if (this.eventQueue.length > this.config.maxEventsInMemory) {
      this.eventQueue.shift(); // Remove oldest
    }

    // Send to endpoint if configured
    if (this.config.endpoint) {
      // Will be sent via flush or immediately for exit events
      if (payload.event_type === 'page_exit') {
        this.sendEvent(payload);
      }
    }
  }

  /**
   * Send event to server endpoint
   */
  private sendEvent(payload: EventPayload): void {
    if (!this.config.endpoint) return;

    try {
      // Use sendBeacon for exit events (more reliable)
      if (payload.event_type === 'page_exit' && navigator.sendBeacon) {
        const data = JSON.stringify(payload);
        const blob = new Blob([data], { type: 'application/json' });
        navigator.sendBeacon(this.config.endpoint, blob);
        return;
      }

      // Use fetch for other events
      if (typeof fetch !== 'undefined') {
        fetch(this.config.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload),
          keepalive: true // Important for reliability
        }).catch(() => {
          // Silently fail - don't break user experience
        });
      }
    } catch (_error) {
      // Silently fail
    }
  }

  /**
   * Flush queued events to server
   */
  private flushEvents(): void {
    if (this.eventQueue.length === 0 || !this.config.endpoint) return;

    const events = [...this.eventQueue];
    this.eventQueue = [];

    // Send all events
    events.forEach(event => {
      this.sendEvent(event);
    });
  }

  /**
   * Start tracking
   */
  start(): void {
    // Start all trackers
    this.clickTracker.start();
    this.inputTracker.start();
    this.pageTracker.start();
    this.exitTracker.start();

    // Setup periodic flush
    if (this.config.endpoint && this.config.flushInterval > 0) {
      this.flushTimer = setInterval(() => {
        this.flushEvents();
      }, this.config.flushInterval);
    }
  }

  /**
   * Stop tracking
   */
  stop(): void {
    // Stop all trackers
    this.clickTracker.stop();
    this.inputTracker.stop();
    this.pageTracker.stop();
    this.exitTracker.stop();

    // Clear flush timer
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }

    // Flush remaining events
    this.flushEvents();
  }

  /**
   * Get all captured events
   */
  getEvents(): EventPayload[] {
    return [...this.eventQueue];
  }

  /**
   * Clear all events
   */
  clearEvents(): void {
    this.eventQueue = [];
  }

  /**
   * Get current session ID
   */
  getSessionId(): string {
    return this.session.getSessionId();
  }
}

// Export types
export type { TrackerConfig, EventPayload, EventType };

