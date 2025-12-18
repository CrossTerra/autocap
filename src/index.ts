/**
 * AutoCap - Privacy-compliant event tracking library
 * Focused on exit point analysis with high-granularity input/click tracking
 */

import { TrackerConfig, EventPayload, StorageType } from './types';
import { SessionManager } from './session';
import { ClickTracker } from './events/click';
import { InputTracker } from './events/input';
import { PageTracker } from './events/page';
import { ExitTracker } from './events/exit';
import { getBrowserMetadata } from './utils/browser';
import { sanitizeUrl, sanitizeReferrer } from './utils/sanitize';
import { initializePolyfills } from './compat/polyfills';

const DEFAULT_CONFIG: Required<Omit<TrackerConfig, 'endpoint'>> & { endpoint?: string } = {
  sessionStorage: 'sessionStorage',
  sessionTimeout: 30 * 60 * 1000, // 30 minutes
  trackClicks: true,
  trackInputs: true,
  inputThrottle: 500, // ms - debounce delay (wait until user stops typing)
  clickThrottle: 0, // no throttle by default
  sanitizeUrls: true,
  excludeQueryParams: true,
  safelist: [], // No default exclusions - we track all inputs (only metadata, never values)
  maxEventsInMemory: 100,
  flushInterval: 5000, // 5 seconds
  enablePolyfills: true
};

export class Tracker {
  private config: Required<Omit<TrackerConfig, 'endpoint'>> & { endpoint?: string };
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
      safelist: this.config.safelist,
      onEvent: (payload) => this.handleEvent(payload)
    });

    this.inputTracker = new InputTracker({
      enabled: this.config.trackInputs,
      throttle: this.config.inputThrottle,
      safelist: this.config.safelist,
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
    if (partial.eventType === 'click' || partial.eventType === 'input') {
      this.session.updateLastActivity();
      // Track interaction for exit detection
      if (partial.data?.clickElement || partial.data?.inputElement) {
        this.exitTracker.trackInteraction(partial.eventType);
      }
    }
  }

  /**
   * Handle page_load specific logic (isNewSession flag)
   */
  private handlePageLoadData(partial: Partial<EventPayload>, data: EventPayload['data']): void {
    if (partial.eventType === 'page_load') {
      const isNewSession = this.session.getIsNewSession();
      data.isNewSession = isNewSession;
      // Mark session as established after first page_load
      if (isNewSession) {
        this.session.markSessionAsEstablished();
      }
    }
  }

  /**
   * Complete event payload with session and browser metadata
   */
  private completePayload(partial: Partial<EventPayload>): EventPayload {
    const now = Date.now();
    const sessionStart = this.session.getSessionStartTime();
    
    // Update session activity for interactive events
    this.updateSessionActivity(partial);

    // Handle page_load specific data
    const data = partial.data || {};
    this.handlePageLoadData(partial, data);

    return {
      sessionId: this.session.getSessionId(),
      sessionStartTime: sessionStart,
      eventTimestamp: now,
      timeSinceSessionStart: now - sessionStart,
      eventType: partial.eventType || 'click',
      url: partial.url || this.getCurrentUrl(),
      referrer: partial.referrer || this.getReferrer(),
      pageTitle: partial.pageTitle || this.getPageTitle(),
      data: data,
      browser: getBrowserMetadata()
    };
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
    const payload = this.completePayload(partial);

    // Add to queue
    this.eventQueue.push(payload);

    // Enforce max events limit
    if (this.eventQueue.length > this.config.maxEventsInMemory) {
      this.eventQueue.shift(); // Remove oldest
    }

    // Send to endpoint if configured
    if (this.config.endpoint) {
      // Will be sent via flush or immediately for exit events
      if (payload.eventType === 'page_exit') {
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
      if (payload.eventType === 'page_exit' && navigator.sendBeacon) {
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
    } catch {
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

// Export default
export default Tracker;

// Export types
export type { TrackerConfig, EventPayload };

