/**
 * Storage abstraction layer with fallbacks
 */

import { StorageType, Storage } from '../types';
import { MemoryStorage } from './memory-storage';
import { isSessionStorageAvailable } from '../compat/polyfills';

export class StorageManager {
  private storage: Storage | null = null;
  private storageType: StorageType;

  constructor(type: StorageType = 'sessionStorage') {
    this.storageType = type;
    this.storage = this.createStorage(type);
  }

  private createStorage(type: StorageType): Storage | null {
    if (type === 'none') {
      return null;
    }

    if (type === 'sessionStorage') {
      if (isSessionStorageAvailable() && typeof window !== 'undefined') {
        return window.sessionStorage;
      }
      // Fallback to memory
      return new MemoryStorage();
    }

    if (type === 'memory') {
      return new MemoryStorage();
    }

    // Fallback to memory for any other type
    return new MemoryStorage();
  }

  getStorage(): Storage | null {
    return this.storage;
  }

  getItem(key: string): string | null {
    if (!this.storage) return null;
    try {
      return this.storage.getItem(key);
    } catch (_error) {
      return null;
    }
  }

  setItem(key: string, value: string): boolean {
    if (!this.storage) return false;
    try {
      this.storage.setItem(key, value);
      return true;
    } catch (_error) {
      return false;
    }
  }

  removeItem(key: string): void {
    if (!this.storage) return;
    try {
      this.storage.removeItem(key);
    } catch (_error) {
      // Ignore errors
    }
  }

  clear(): void {
    if (!this.storage) return;
    try {
      this.storage.clear();
    } catch (_error) {
      // Ignore errors
    }
  }
}

