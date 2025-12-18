/**
 * Input event tracking (privacy-safe: no values, only metadata)
 */

import { EventPayload } from '../types';
import { sanitizeFieldName, sanitizeElementId, sanitizeClassName, sanitizeElementName } from '../utils/sanitize';
import { debounce } from '../utils/throttle';

export interface InputTrackerConfig {
  enabled: boolean;
  throttle: number;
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
   * Extract element metadata from input element
   */
  private extractElementMetadata(target: HTMLInputElement | HTMLTextAreaElement): {
    tagName: string;
    id?: string;
    className?: string;
    name?: string;
  } {
    const tagName = target.tagName.toLowerCase();
    const elementId = sanitizeElementId(target.id);
    const elementClassName = sanitizeClassName(target.className);
    const elementName = sanitizeElementName(target.name);

    return {
      tagName,
      ...(elementId && { id: elementId }),
      ...(elementClassName && { className: elementClassName }),
      ...(elementName && { name: elementName })
    };
  }

  /**
   * Check if element is an actual input/textarea element
   */
  private isInputElement(element: Element | null): element is HTMLInputElement | HTMLTextAreaElement {
    if (!element) return false;
    const tagName = element.tagName.toLowerCase();
    return tagName === 'input' || tagName === 'textarea';
  }

  /**
   * Build input element payload with all metadata
   */
  private buildInputElementPayload(target: HTMLInputElement | HTMLTextAreaElement): EventPayload['data']['inputElement'] {
    const inputLength = target.value ? target.value.length : 0;
    const inputType = target.type || 'text';
    const fieldName = sanitizeFieldName(target.name || target.id);
    const elementMetadata = this.extractElementMetadata(target);
    
    return {
      tagName: elementMetadata.tagName,
      ...(elementMetadata.id && { id: elementMetadata.id }),
      ...(elementMetadata.className && { className: elementMetadata.className }),
      ...(elementMetadata.name && { name: elementMetadata.name }),
      inputType,
      inputLength,
      ...(fieldName && { fieldName })
    };
  }

  /**
   * Handle input event (privacy-safe: never store values, only metadata)
   */
  private handleInput = (event: Event): void => {
    if (!this.config.enabled) return;

    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    if (!target || !this.isInputElement(target)) return;

    const inputElement = this.buildInputElementPayload(target);

    // Create payload (will be completed by main tracker)
    const payload: Partial<EventPayload> = {
      eventType: 'input',
      data: {
        inputElement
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
      // Track input events (typing only)
      document.addEventListener('input', this.debouncedHandler);
      
      this.boundHandlers.push(
        { event: 'input', handler: this.debouncedHandler, target: document }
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

