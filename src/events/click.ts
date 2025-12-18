/**
 * Click and tap event tracking
 */

import { EventPayload } from '../types';
import { sanitizeElementId, sanitizeClassName, sanitizeUrl, sanitizeElementName } from '../utils/sanitize';
import { throttle } from '../utils/throttle';

export interface ClickTrackerConfig {
  enabled: boolean;
  throttle: number;
  onEvent: (payload: EventPayload) => void;
}

export class ClickTracker {
  private config: ClickTrackerConfig;
  private boundHandlers: Array<{ event: string; handler: EventListener; target: EventTarget }> = [];

  constructor(config: ClickTrackerConfig) {
    this.config = config;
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
   * Find parent element that is an <a> or <button> tag
   */
  private findParentLinkOrButton(element: Element | null): Element | null {
    if (!element) return null;
    
    let current: Element | null = element;
    const maxDepth = 10; // Prevent infinite loops
    let depth = 0;
    
    while (current && depth < maxDepth) {
      const tagName = current.tagName.toLowerCase();
      if (tagName === 'a' || tagName === 'button') {
        return current;
      }
      current = current.parentElement;
      depth++;
    }
    
    return null;
  }

  /**
   * Extract top-level element fields
   */
  private extractTopLevelFields(element: Element): Partial<EventPayload> {
    const tagName = element.tagName.toLowerCase();
    const htmlElement = element as HTMLElement;
    const textLength = element.textContent ? element.textContent.length : 0;
    
    const topLevel: Partial<EventPayload> = {
      element_tag: tagName,
      element_text_len: textLength
    };
    
    const id = sanitizeElementId(htmlElement.id);
    const className = sanitizeClassName(htmlElement.className);
    const name = sanitizeElementName(htmlElement.getAttribute('name') || htmlElement.getAttribute('data-name'));
    
    if (id) topLevel.element_id = id;
    if (className) topLevel.element_class = className;
    if (name) topLevel.element_name = name;
    
    return topLevel;
  }

  /**
   * Extract link metadata for anchor elements
   */
  private extractLinkMetadata(element: HTMLAnchorElement, data: EventPayload['data']): void {
    const href = element.href || element.getAttribute('href');
    if (href) {
      data.link_url = sanitizeUrl(href);
    }
    const textContent = element.textContent ? element.textContent.trim() : null;
    if (textContent) {
      data.link_text = this.truncateText(textContent, 200);
    }
  }

  /**
   * Extract button metadata for button/input elements
   */
  private extractButtonMetadata(element: Element, data: EventPayload['data']): void {
    const tagName = element.tagName.toLowerCase();
    
    if (tagName === 'button') {
      const textContent = element.textContent ? element.textContent.trim() : null;
      if (textContent) {
        data.button_text = this.truncateText(textContent, 200);
      }
    } else if (tagName === 'input') {
      const inputElement = element as HTMLInputElement;
      if (inputElement.type === 'button' || inputElement.type === 'submit') {
        const textContent = inputElement.value ? inputElement.value.trim() : null;
        if (textContent) {
          data.button_text = this.truncateText(textContent, 200);
        }
      }
    }
  }

  /**
   * Extract element metadata (no PII)
   * Returns both top-level fields and data fields
   */
  private extractElementMetadata(element: Element, event: MouseEvent | TouchEvent): {
    topLevel: Partial<EventPayload>;
    data: EventPayload['data'];
  } {
    const tagName = element.tagName.toLowerCase();
    const topLevel = this.extractTopLevelFields(element);
    const coordinates = this.getEventCoordinates(event);

    const data: EventPayload['data'] = {};
    if (coordinates) {
      data.coordinates = coordinates;
    }

    if (tagName === 'a' && element instanceof HTMLAnchorElement) {
      this.extractLinkMetadata(element, data);
    } else if (tagName === 'button' || tagName === 'input') {
      this.extractButtonMetadata(element, data);
    }

    return { topLevel, data };
  }

  /**
   * Handle click/tap event
   */
  private handleClick = (event: MouseEvent | TouchEvent): void => {
    if (!this.config.enabled) return;

    let target = event.target as Element;
    if (!target || !target.tagName) return;

    // Check if any parent element is an <a> or <button> tag
    const parentLinkOrButton = this.findParentLinkOrButton(target);
    if (parentLinkOrButton) {
      // Use the parent element instead
      target = parentLinkOrButton;
    }

    const { topLevel, data } = this.extractElementMetadata(target, event);
    
    // Create payload (will be completed by main tracker)
    const payload: Partial<EventPayload> = {
      event_type: 'click',
      ...topLevel,
      data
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

