/**
 * Page load and SPA navigation tracking
 */

import { EventPayload } from '../types';
import { sanitizeUrl, sanitizeReferrer } from '../utils/sanitize';

export interface PageTrackerConfig {
  enabled: boolean;
  sanitizeUrls: boolean;
  excludeQueryParams: boolean;
  onEvent: (payload: EventPayload) => void;
}

export class PageTracker {
  private config: PageTrackerConfig;
  private boundHandlers: Array<{ event: string; handler: EventListener; target: EventTarget }> = [];
  private previousUrl = '';
  private loadStartTime = 0;

  constructor(config: PageTrackerConfig) {
    this.config = config;
    if (typeof window !== 'undefined') {
      this.previousUrl = this.getCurrentUrl();
      this.loadStartTime = performance.now ? performance.now() : Date.now();
    }
  }

  /**
   * Get current URL (sanitized if configured)
   */
  private getCurrentUrl(): string {
    if (typeof window === 'undefined') return '';
    const url = window.location.href;
    return this.config.sanitizeUrls ? sanitizeUrl(url) : url;
  }

  /**
   * Get page title
   */
  private getPageTitle(): string {
    if (typeof document === 'undefined') return '';
    return document.title || '';
  }

  /**
   * Get referrer (sanitized if configured)
   */
  private getReferrer(): string {
    if (typeof document === 'undefined') return '';
    const referrer = document.referrer || '';
    return this.config.sanitizeUrls ? sanitizeReferrer(referrer) : referrer;
  }

  /**
   * Track page load
   */
  private trackPageLoad(): void {
    if (!this.config.enabled) return;

    const loadTime = performance.now ? performance.now() - this.loadStartTime : 0;

    const payload: Partial<EventPayload> = {
      eventType: 'page_load',
      url: this.getCurrentUrl(),
      referrer: this.getReferrer(),
      pageTitle: this.getPageTitle(),
      data: {
        loadTime: Math.round(loadTime),
        previousUrl: this.previousUrl || undefined
      }
    };

    this.config.onEvent(payload as EventPayload);
    
    // Update previous URL for next navigation
    this.previousUrl = this.getCurrentUrl();
  }

  /**
   * Track SPA page change
   */
  private trackPageChange = (): void => {
    if (!this.config.enabled) return;

    const payload: Partial<EventPayload> = {
      eventType: 'page_load',
      url: this.getCurrentUrl(),
      referrer: this.getReferrer(),
      pageTitle: this.getPageTitle(),
      data: {
        previousUrl: this.previousUrl || undefined
      }
    };

    this.config.onEvent(payload as EventPayload);
    
    // Update previous URL
    this.previousUrl = this.getCurrentUrl();
  };

  /**
   * Setup SPA navigation tracking
   */
  private setupSPATracking(): void {
    if (typeof window === 'undefined' || typeof history === 'undefined') return;

    // Track popstate (browser back/forward)
    window.addEventListener('popstate', this.trackPageChange);
    this.boundHandlers.push({ event: 'popstate', handler: this.trackPageChange, target: window });

    // Monkey-patch pushState using arrow function to preserve context
    const originalPushState = history.pushState;
    const trackPageChange = this.trackPageChange.bind(this);
    history.pushState = ((state: unknown, title: string, url?: string | URL | null) => {
      originalPushState.call(history, state, title, url);
      // Small delay to ensure URL is updated
      setTimeout(() => {
        trackPageChange();
      }, 0);
    }) as typeof history.pushState;

    // Monkey-patch replaceState using arrow function to preserve context
    const originalReplaceState = history.replaceState;
    history.replaceState = ((state: unknown, title: string, url?: string | URL | null) => {
      originalReplaceState.call(history, state, title, url);
      setTimeout(() => {
        trackPageChange();
      }, 0);
    }) as typeof history.replaceState;

    // Track hash changes
    window.addEventListener('hashchange', this.trackPageChange);
    this.boundHandlers.push({ event: 'hashchange', handler: this.trackPageChange, target: window });
  }

  /**
   * Start tracking page loads
   */
  start(): void {
    if (!this.config.enabled) return;

    if (typeof window !== 'undefined') {
      // Track initial page load
      if (document.readyState === 'complete') {
        this.trackPageLoad();
      } else {
        window.addEventListener('load', () => this.trackPageLoad());
        this.boundHandlers.push({ event: 'load', handler: () => this.trackPageLoad(), target: window });
      }

      // Setup SPA tracking
      this.setupSPATracking();
    }
  }

  /**
   * Stop tracking page loads
   */
  stop(): void {
    this.boundHandlers.forEach(({ event, handler, target }) => {
      target.removeEventListener(event, handler);
    });
    this.boundHandlers = [];
  }
}

