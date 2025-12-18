/**
 * Input event tracking (privacy-safe: no values, only metadata)
 */

import { EventPayload } from '../types';
import { sanitizeFieldName } from '../utils/sanitize';
import { debounce } from '../utils/throttle';

export interface InputTrackerConfig {
  enabled: boolean;
  throttle: number;
  minLength?: number; // minimum characters before tracking
  safelist: string[];
  onEvent: (payload: EventPayload) => void;
}

export class InputTracker {
  private config: InputTrackerConfig;
  private boundHandlers: Array<{ event: string; handler: EventListener; target: EventTarget }> = [];

  constructor(config: InputTrackerConfig) {
    this.config = config;
  }

  /**
   * Check if element should be excluded (safelist)
   */
  private shouldExclude(element: Element): boolean {
    if (!this.config.safelist || this.config.safelist.length === 0) {
      return false;
    }

    for (const selector of this.config.safelist) {
      try {
        if (element.matches && element.matches(selector)) {
          return true;
        }
      } catch (_error) {
        // Invalid selector, skip
      }
    }

    return false;
  }

  /**
   * Handle input event (privacy-safe: never store values)
   */
  private handleInput = (event: Event): void => {
    if (!this.config.enabled) return;

    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    if (!target) return;

    // Check safelist
    if (this.shouldExclude(target)) return;

    // Never access or store the value - only get length
    const inputLength = target.value ? target.value.length : 0;
    
    // Only track if minimum length threshold is met
    const minLength = this.config.minLength || 0;
    if (inputLength < minLength) return;

    const inputType = target.type || 'text';
    const fieldName = sanitizeFieldName(target.name || target.id);

    // Create payload (will be completed by main tracker)
    const payload: Partial<EventPayload> = {
      eventType: 'input',
      data: {
        inputType,
        inputLength,
        fieldName
      }
    };

    // Call callback (main tracker will complete the payload)
    this.config.onEvent(payload as EventPayload);
  };

  /**
   * Debounced input handler
   */
  private debouncedHandler!: (event: Event) => void;

  /**
   * Start tracking input events
   */
  start(): void {
    if (!this.config.enabled) return;

    // Create debounced handler (wait until user stops typing)
    this.debouncedHandler = debounce(this.handleInput, this.config.throttle) as (event: Event) => void;

    if (typeof document !== 'undefined') {
      // Track input events (typing)
      document.addEventListener('input', this.debouncedHandler);
      
      // Track focus/blur for field interaction
      const focusHandler = (e: Event) => {
        this.handleInput(e);
      };
      const blurHandler = (e: Event) => {
        this.handleInput(e);
      };
      
      document.addEventListener('focus', focusHandler, true);
      document.addEventListener('blur', blurHandler, true);
      
      this.boundHandlers.push(
        { event: 'input', handler: this.debouncedHandler, target: document },
        { event: 'focus', handler: focusHandler, target: document },
        { event: 'blur', handler: blurHandler, target: document }
      );
    }
  }

  /**
   * Stop tracking input events
   */
  stop(): void {
    this.boundHandlers.forEach(({ event, handler, target }) => {
      target.removeEventListener(event, handler);
    });
    this.boundHandlers = [];
  }
}

