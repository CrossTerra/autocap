/**
 * Click and tap event tracking
 */

import { EventPayload } from '../types';
import { sanitizeElementId, sanitizeClassName, sanitizeUrl, sanitizeElementName } from '../utils/sanitize';

export interface ClickTrackerConfig {
  enabled: boolean;
  throttle: number;
  onEvent: (payload: EventPayload) => void;
}

export class ClickTracker {
  private config: ClickTrackerConfig;
  private boundHandlers: Array<{ event: string; handler: EventListener; target: EventTarget }> = [];
  private isTouchDevice: boolean = false;
  private touchStartX: number = 0;
  private touchStartY: number = 0;
  private touchMoved: boolean = false;

  constructor(config: ClickTrackerConfig) {
    this.config = config;
    // Detect touch device at initialization time
    if (typeof window !== 'undefined') {
      this.isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    }
  }


  /**
   * Get event coordinates
   */
  private getEventCoordinates(event: MouseEvent | TouchEvent): { x: number; y: number } | undefined {
    if ('clientX' in event && 'clientY' in event) {
      return { x: event.clientX, y: event.clientY };
    }
    // For touchend events, use changedTouches instead of touches
    if ('changedTouches' in event && event.changedTouches.length > 0) {
      const touch = event.changedTouches[0];
      return { x: touch.clientX, y: touch.clientY };
    }
    // Fallback for touchstart (shouldn't be used anymore)
    if ('touches' in event && event.touches.length > 0) {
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
  private extractLinkMetadata(element: HTMLAnchorElement, payload: Partial<EventPayload>): void {
    const href = element.href || element.getAttribute('href');
    if (href) {
      payload.link_url = sanitizeUrl(href);
    }
    const textContent = element.textContent ? element.textContent.trim() : null;
    if (textContent) {
      payload.link_text = this.truncateText(textContent, 200);
    }
  }

  /**
   * Extract button metadata for button/input elements
   */
  private extractButtonMetadata(element: Element, payload: Partial<EventPayload>): void {
    const tagName = element.tagName.toLowerCase();
    
    if (tagName === 'button') {
      const textContent = element.textContent ? element.textContent.trim() : null;
      if (textContent) {
        payload.button_text = this.truncateText(textContent, 200);
      }
    } else if (tagName === 'input') {
      const inputElement = element as HTMLInputElement;
      if (inputElement.type === 'button' || inputElement.type === 'submit') {
        const textContent = inputElement.value ? inputElement.value.trim() : null;
        if (textContent) {
          payload.button_text = this.truncateText(textContent, 200);
        }
      }
    }
  }

  /**
   * Extract element metadata (no PII)
   * Returns flattened payload fields
   */
  private extractElementMetadata(element: Element, event: MouseEvent | TouchEvent): Partial<EventPayload> {
    const tagName = element.tagName.toLowerCase();
    const payload = this.extractTopLevelFields(element);
    const coordinates = this.getEventCoordinates(event);

    if (coordinates) {
      payload.click_x = coordinates.x;
      payload.click_y = coordinates.y;
    }

    if (tagName === 'a' && element instanceof HTMLAnchorElement) {
      this.extractLinkMetadata(element, payload);
    } else if (tagName === 'button' || tagName === 'input') {
      this.extractButtonMetadata(element, payload);
    }

    return payload;
  }

  /**
   * Handle touch start to track initial position
   */
  private handleTouchStart = (event: TouchEvent): void => {
    if (!this.config.enabled || !event.touches || event.touches.length === 0) return;
    
    const touch = event.touches[0];
    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;
    this.touchMoved = false;
  };

  /**
   * Handle touch move to detect swipes
   */
  private handleTouchMove = (event: TouchEvent): void => {
    if (!this.config.enabled || !event.touches || event.touches.length === 0) return;
    
    const touch = event.touches[0];
    const deltaX = Math.abs(touch.clientX - this.touchStartX);
    const deltaY = Math.abs(touch.clientY - this.touchStartY);
    
    // If moved more than 10px in any direction, consider it a swipe, not a tap
    if (deltaX > 10 || deltaY > 10) {
      this.touchMoved = true;
    }
  };

  /**
   * Handle click/tap event
   */
  private handleClick = (event: MouseEvent | TouchEvent): void => {
    if (!this.config.enabled) return;

    // For touch events, ignore if it was a swipe
    if ('changedTouches' in event && this.touchMoved) {
      return;
    }

    let target = event.target as Element;
    if (!target || !target.tagName) return;

    // Check if any parent element is an <a> or <button> tag
    const parentLinkOrButton = this.findParentLinkOrButton(target);
    if (parentLinkOrButton) {
      // Use the parent element instead
      target = parentLinkOrButton;
    }

    const payload = this.extractElementMetadata(target, event);
    
    // Create payload (will be completed by main tracker)
    payload.event_type = 'click';

    // Call callback (main tracker will complete the payload)
    this.config.onEvent(payload as EventPayload);
  };

  /**
   * Start tracking clicks
   */
  start(): void {
    if (!this.config.enabled) return;

    if (typeof document !== 'undefined') {
      if (this.isTouchDevice) {
        // On touch devices, track start, move, and end to distinguish taps from swipes
        const touchStartHandler = (e: Event) => {
          this.handleTouchStart(e as TouchEvent);
        };
        
        const touchMoveHandler = (e: Event) => {
          this.handleTouchMove(e as TouchEvent);
        };
        
        const touchEndHandler = (e: Event) => {
          this.handleClick(e as TouchEvent);
        };
        
        document.addEventListener('touchstart', touchStartHandler, { passive: true });
        document.addEventListener('touchmove', touchMoveHandler, { passive: true });
        document.addEventListener('touchend', touchEndHandler, { passive: true });
        
        this.boundHandlers.push(
          { event: 'touchstart', handler: touchStartHandler, target: document },
          { event: 'touchmove', handler: touchMoveHandler, target: document },
          { event: 'touchend', handler: touchEndHandler, target: document }
        );
      } else {
        // On non-touch devices (desktop), use click
        const clickHandler = (e: Event) => {
          this.handleClick(e as MouseEvent);
        };
        
        document.addEventListener('click', clickHandler);
        this.boundHandlers.push({ event: 'click', handler: clickHandler, target: document });
      }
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

