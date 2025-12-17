/**
 * Click and tap event tracking
 */

import { EventPayload } from '../types';
import { sanitizeElementId, sanitizeClassName, sanitizeUrl } from '../utils/sanitize';
import { throttle } from '../utils/throttle';

export interface ClickTrackerConfig {
  enabled: boolean;
  throttle: number;
  safelist: string[];
  onEvent: (payload: EventPayload) => void;
}

export class ClickTracker {
  private config: ClickTrackerConfig;
  private boundHandlers: Array<{ event: string; handler: EventListener; target: EventTarget }> = [];

  constructor(config: ClickTrackerConfig) {
    this.config = config;
  }

  /**
   * Check if element should be excluded (safelist)
   */
  private shouldExclude(element: Element): boolean {
    if (!this.config.safelist || this.config.safelist.length === 0) {
      return false;
    }

    // Check if element matches any safelist selector
    for (const selector of this.config.safelist) {
      try {
        if (element.matches && element.matches(selector)) {
          return true;
        }
      } catch {
        // Invalid selector, skip
      }
    }

    return false;
  }

  /**
   * Extract element metadata (no PII)
   */
  private extractElementMetadata(element: Element, event: MouseEvent | TouchEvent): EventPayload['data']['element'] {
    const tagName = element.tagName.toLowerCase();
    const id = sanitizeElementId((element as HTMLElement).id);
    const className = sanitizeClassName((element as HTMLElement).className);
    
    // Get text length, not content
    const textLength = element.textContent ? element.textContent.length : 0;
    
    // Get coordinates
    let coordinates: { x: number; y: number } | undefined;
    if ('clientX' in event && 'clientY' in event) {
      coordinates = { x: event.clientX, y: event.clientY };
    } else if (event.type === 'touchstart' && 'touches' in event && event.touches.length > 0) {
      const touch = event.touches[0];
      coordinates = { x: touch.clientX, y: touch.clientY };
    }

    const metadata: EventPayload['data']['element'] = {
      tagName,
      id,
      className,
      textLength,
      coordinates
    };

    // If element is a link, extract URL and text content
    if (tagName === 'a' && element instanceof HTMLAnchorElement) {
      const href = element.href || element.getAttribute('href');
      if (href) {
        // Sanitize the URL (remove query params and hash)
        metadata.linkUrl = sanitizeUrl(href);
      }

      // Get text content (limit to 200 characters to avoid capturing too much)
      const textContent = element.textContent?.trim();
      if (textContent) {
        metadata.linkText = textContent.length > 200 
          ? textContent.substring(0, 200) + '...' 
          : textContent;
      }
    }

    // If element is a button, extract text content
    if (tagName === 'button') {
      const textContent = element.textContent?.trim();
      if (textContent) {
        metadata.buttonText = textContent.length > 200 
          ? textContent.substring(0, 200) + '...' 
          : textContent;
      }
    } else if (tagName === 'input') {
      const inputElement = element as HTMLInputElement;
      if (inputElement.type === 'button' || inputElement.type === 'submit') {
        const textContent = inputElement.value?.trim();
        if (textContent) {
          metadata.buttonText = textContent.length > 200 
            ? textContent.substring(0, 200) + '...' 
            : textContent;
        }
      }
    }

    return metadata;
  }

  /**
   * Handle click/tap event
   */
  private handleClick = (event: MouseEvent | TouchEvent): void => {
    if (!this.config.enabled) return;

    const target = event.target as Element;
    if (!target || !target.tagName) return;

    // Check safelist
    if (this.shouldExclude(target)) return;

    const elementData = this.extractElementMetadata(target, event);
    
    // Create payload (will be completed by main tracker)
    const payload: Partial<EventPayload> = {
      eventType: event.type === 'touchstart' ? 'click' : 'click', // Both are clicks
      data: {
        element: elementData
      }
    };

    // Call callback (main tracker will complete the payload)
    this.config.onEvent(payload as EventPayload);
  };

  /**
   * Throttled click handler
   */
  private throttledHandler!: (event: Event) => void;

  /**
   * Start tracking clicks
   */
  start(): void {
    if (!this.config.enabled) return;

    // Create throttled handler
    this.throttledHandler = throttle(this.handleClick, this.config.throttle) as (event: Event) => void;

    // Track mouse clicks (desktop)
    const clickHandler = (e: Event) => {
      if (typeof window !== 'undefined' && 'ontouchstart' in window) {
        // Skip on touch devices
        return;
      }
      this.throttledHandler(e);
    };

    // Track touch events (mobile)
    const touchHandler = (e: Event) => {
      this.throttledHandler(e);
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('click', clickHandler);
      document.addEventListener('touchstart', touchHandler);
      
      this.boundHandlers.push(
        { event: 'click', handler: clickHandler, target: document },
        { event: 'touchstart', handler: touchHandler, target: document }
      );
    }
  }

  /**
   * Stop tracking clicks
   */
  stop(): void {
    this.boundHandlers.forEach(({ event, handler, target }) => {
      target.removeEventListener(event, handler);
    });
    this.boundHandlers = [];
  }
}

