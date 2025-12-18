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
      } catch (_error) {
        // Invalid selector, skip
      }
    }

    return false;
  }

  /**
   * Get event coordinates
   */
  private getEventCoordinates(event: MouseEvent | TouchEvent): { x: number; y: number } | undefined {
    if ('clientX' in event && 'clientY' in event) {
      return { x: event.clientX, y: event.clientY };
    }
    if (event.type === 'touchstart' && 'touches' in event && event.touches.length > 0) {
      const touch = event.touches[0];
      return { x: touch.clientX, y: touch.clientY };
    }
    return undefined;
  }

  /**
   * Truncate text to max length
   */
  private truncateText(text: string, maxLength: number): string {
    if (text.length > maxLength) {
      return text.substring(0, maxLength) + '...';
    }
    return text;
  }

  /**
   * Extract link metadata
   */
  private extractLinkMetadata(element: HTMLAnchorElement, metadata: NonNullable<EventPayload['data']['element']>): void {
    const href = element.href || element.getAttribute('href');
    if (href) {
      metadata.linkUrl = sanitizeUrl(href);
    }

    const textContent = element.textContent ? element.textContent.trim() : null;
    if (textContent) {
      metadata.linkText = this.truncateText(textContent, 200);
    }
  }

  /**
   * Extract button metadata
   */
  private extractButtonMetadata(element: Element, metadata: NonNullable<EventPayload['data']['element']>): void {
    const tagName = element.tagName.toLowerCase();
    
    if (tagName === 'button') {
      const textContent = element.textContent ? element.textContent.trim() : null;
      if (textContent) {
        metadata.buttonText = this.truncateText(textContent, 200);
      }
    } else if (tagName === 'input') {
      const inputElement = element as HTMLInputElement;
      if (inputElement.type === 'button' || inputElement.type === 'submit') {
        const textContent = inputElement.value ? inputElement.value.trim() : null;
        if (textContent) {
          metadata.buttonText = this.truncateText(textContent, 200);
        }
      }
    }
  }

  /**
   * Extract element metadata (no PII)
   */
  private extractElementMetadata(element: Element, event: MouseEvent | TouchEvent): EventPayload['data']['element'] {
    const tagName = element.tagName.toLowerCase();
    const id = sanitizeElementId((element as HTMLElement).id);
    const className = sanitizeClassName((element as HTMLElement).className);
    const textLength = element.textContent ? element.textContent.length : 0;
    const coordinates = this.getEventCoordinates(event);

    const metadata: EventPayload['data']['element'] = {
      tagName,
      id,
      className,
      textLength,
      coordinates
    };

    if (tagName === 'a' && element instanceof HTMLAnchorElement) {
      this.extractLinkMetadata(element, metadata);
    }

    if (tagName === 'button' || tagName === 'input') {
      this.extractButtonMetadata(element, metadata);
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

