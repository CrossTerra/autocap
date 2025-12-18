/**
 * Session management - unique session IDs, timing, and persistence
 */

import { StorageManager } from '../storage';
import { StorageType } from '../types';

const SESSION_ID_KEY = 'autocap_session_id';
const SESSION_START_KEY = 'autocap_session_start';

export class SessionManager {
  private sessionId: string;
  private startTime: number;
  private lastActivity: number;
  private storage: StorageManager;
  private isNewSession: boolean; // Track if this session was just created

  constructor(storageType: StorageType = 'sessionStorage') {
    this.storage = new StorageManager(storageType);
    const existingSessionId = this.storage.getItem(SESSION_ID_KEY);
    this.sessionId = this.getOrCreateSessionId();
    this.startTime = this.getOrCreateStartTime();
    this.lastActivity = Date.now();
    // Session is new if there was no existing session ID
    this.isNewSession = !existingSessionId;
  }

  /**
   * Generate a UUID v4
   */
  private generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  /**
   * Get existing session ID or create new one
   */
  private getOrCreateSessionId(): string {
    const stored = this.storage.getItem(SESSION_ID_KEY);
    if (stored) {
      return stored;
    }

    const newId = this.generateUUID();
    this.storage.setItem(SESSION_ID_KEY, newId);
    return newId;
  }

  /**
   * Get existing session start time or create new one
   */
  private getOrCreateStartTime(): number {
    const stored = this.storage.getItem(SESSION_START_KEY);
    if (stored) {
      const startTime = parseInt(stored, 10);
      if (!isNaN(startTime)) {
        return startTime;
      }
    }

    const startTime = Date.now();
    this.storage.setItem(SESSION_START_KEY, startTime.toString());
    return startTime;
  }

  /**
   * Get current session ID
   */
  getSessionId(): string {
    return this.sessionId;
  }

  /**
   * Get session start timestamp
   */
  getSessionStartTime(): number {
    return this.startTime;
  }

  /**
   * Update last activity timestamp
   */
  updateLastActivity(): void {
    this.lastActivity = Date.now();
  }

  /**
   * Get time since session started (in milliseconds)
   */
  getSessionDuration(): number {
    return Date.now() - this.startTime;
  }

  /**
   * Get time since last activity (in milliseconds)
   */
  getTimeSinceLastActivity(): number {
    return Date.now() - this.lastActivity;
  }

  /**
   * Check if this is a new session (just created)
   */
  getIsNewSession(): boolean {
    return this.isNewSession;
  }

  /**
   * Mark session as no longer new (after first page_load)
   */
  markSessionAsEstablished(): void {
    this.isNewSession = false;
  }

  /**
   * Reset session (create new session ID and start time)
   */
  reset(): void {
    this.sessionId = this.generateUUID();
    this.startTime = Date.now();
    this.lastActivity = Date.now();
    this.isNewSession = true; // Mark as new after reset
    this.storage.setItem(SESSION_ID_KEY, this.sessionId);
    this.storage.setItem(SESSION_START_KEY, this.startTime.toString());
  }
}

