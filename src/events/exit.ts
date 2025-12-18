/**
 * Exit point detection - track where users leave
 */

import { EventPayload } from '../types';
import { sanitizeElementId, sanitizeClassName } from '../utils/sanitize';

export interface ExitTrackerConfig {
  enabled: boolean;
  onEvent: (payload: EventPayload) => void;
}

export class ExitTracker {
  private config: ExitTrackerConfig;
  private boundHandlers: Array<{ event: string; handler: EventListener; target: EventTarget }> = [];
  private lastInteraction: { type: string; element?: Element; timestamp: number } | null = null;
  private pageStartTime = 0;
  private exitEventSent = false;

  constructor(config: ExitTrackerConfig) {
    this.config = config;
    if (typeof window !== 'undefined') {
      this.pageStartTime = Date.now();
    }
  }

  /**
   * Track last interaction before exit
   */
  trackInteraction(type: string, element?: Element): void {
    this.lastInteraction = {
      type,
      element: element || undefined,
      timestamp: Date.now()
    };
  }

  /**
   * Extract exit element metadata and add to payload
   */
  private addExitElementMetadata(element: Element | undefined, payload: Partial<EventPayload>): void {
    if (!element) return;

    payload.exit_element_tag = element.tagName.toLowerCase();
    const id = sanitizeElementId((element as HTMLElement).id);
    const className = sanitizeClassName((element as HTMLElement).className);
    if (id) payload.exit_element_id = id;
    if (className) payload.exit_element_class = className;
  }

  /**
   * Track exit event
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private trackExit = (_event: BeforeUnloadEvent | Event): void => {
    if (!this.config.enabled || this.exitEventSent) return;

    // Mark as sent to prevent duplicate events from multiple listeners
    this.exitEventSent = true;

    const timeOnPage = Date.now() - this.pageStartTime;
    const lastInteractionType = this.lastInteraction ? this.lastInteraction.type : 'unknown';

    const payload: Partial<EventPayload> = {
      event_type: 'page_exit',
      last_interaction: lastInteractionType,
      time_on_page: timeOnPage
    };

    if (this.lastInteraction && this.lastInteraction.element) {
      this.addExitElementMetadata(this.lastInteraction.element, payload);
    }

    // Use sendBeacon for reliable exit tracking
    this.config.onEvent(payload as EventPayload);
  };

  /**
   * Start tracking exit events
   */
  start(): void {
    if (!this.config.enabled) return;

    if (typeof window !== 'undefined') {
      // Reset flag when starting (in case tracker is restarted)
      this.exitEventSent = false;

      // Track beforeunload (most reliable)
      window.addEventListener('beforeunload', this.trackExit);
      this.boundHandlers.push({ event: 'beforeunload', handler: this.trackExit, target: window });

      // Track unload as backup
      window.addEventListener('unload', this.trackExit);
      this.boundHandlers.push({ event: 'unload', handler: this.trackExit, target: window });

      // Track pagehide (for mobile browsers)
      window.addEventListener('pagehide', this.trackExit);
      this.boundHandlers.push({ event: 'pagehide', handler: this.trackExit, target: window });
    }
  }

  /**
   * Stop tracking exit events
   */
  stop(): void {
    this.boundHandlers.forEach(({ event, handler, target }) => {
      target.removeEventListener(event, handler);
    });
    this.boundHandlers = [];
  }
}

