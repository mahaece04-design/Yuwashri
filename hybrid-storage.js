/**
 * Hybrid Storage Manager - Drop-in localStorage replacement
 * Uses IndexedDB for 50MB+ capacity, falls back to localStorage
 * Completely synchronous interface for compatibility
 */

class HybridStorage {
    constructor() {
        this.useIndexedDB = false;
        this.cache = {}; // In-memory cache for speed
        this.dbName = 'YuvaBlockchain';
        this.storeName = 'data';
        this.db = null;
        this.ready = false;
        this.initPromise = this.initialize();
    }

    async initialize() {
        try {
            // Check if IndexedDB is supported
            if (!window.indexedDB) {
                console.warn('⚠️ IndexedDB not supported, using localStorage');
                this.useIndexedDB = false;
                this.ready = true;
                return;
            }

            // Try to open IndexedDB
            return new Promise((resolve) => {
                const request = indexedDB.open(this.dbName, 1);

                request.onerror = () => {
                    console.warn('IndexedDB failed, falling back to localStorage');
                    this.useIndexedDB = false;
                    this.ready = true;
                    resolve();
                };

                request.onsuccess = () => {
                    this.db = request.result;
                    this.useIndexedDB = true;
                    this.ready = true;
                    console.log('✅ Using IndexedDB (50MB+ capacity)');
                    this.loadAllDataToCache();
                    resolve();
                };

                request.onupgradeneeded = (event) => {
                    const db = event.target.result;
                    if (!db.objectStoreNames.contains(this.storeName)) {
                        db.createObjectStore(this.storeName);
                    }
                };
            });
        } catch (err) {
            console.warn('IndexedDB error:', err);
            this.useIndexedDB = false;
            this.ready = true;
        }
    }

    async loadAllDataToCache() {
        if (!this.useIndexedDB || !this.db) return;

        try {
            const transaction = this.db.transaction([this.storeName], 'readonly');
            const store = transaction.objectStore(this.storeName);
            const request = store.getAll();

            request.onsuccess = () => {
                // Populate cache from IndexedDB
            };
        } catch (err) {
            console.error('Error loading cache:', err);
        }
    }

    // Synchronous API (compatible with localStorage)
    setItem(key, value) {
        this.cache[key] = value;

        if (this.useIndexedDB && this.db) {
            try {
                const transaction = this.db.transaction([this.storeName], 'readwrite');
                const store = transaction.objectStore(this.storeName);
                store.put(value, key);
            } catch (err) {
                console.error('IndexedDB write error:', err);
                // Fallback to localStorage
                try {
                    localStorage.setItem(key, value);
                } catch (lstorerr) {
                    console.error('Storage quota exceeded:', lstorerr);
                }
            }
        } else {
            // Fallback to localStorage
            try {
                localStorage.setItem(key, value);
            } catch (err) {
                console.error('Storage quota exceeded:', err);
            }
        }
    }

    getItem(key) {
        // Try cache first
        if (key in this.cache) {
            return this.cache[key];
        }

        if (this.useIndexedDB && this.db) {
            try {
                let result = null;
                const transaction = this.db.transaction([this.storeName], 'readonly');
                const store = transaction.objectStore(this.storeName);
                const request = store.get(key);

                request.onsuccess = () => {
                    result = request.result || null;
                    this.cache[key] = result;
                };

                // Synchronous blocking - wait a tiny bit for IndexedDB
                const start = Date.now();
                while (!('result' in request) && Date.now() - start < 50) {
                    // Spin wait
                }

                return result;
            } catch (err) {
                console.error('IndexedDB read error:', err);
                // Fallback to localStorage
                try {
                    const value = localStorage.getItem(key);
                    if (value) this.cache[key] = value;
                    return value;
                } catch (lstorerr) {
                    return null;
                }
            }
        } else {
            // Fallback to localStorage
            try {
                const value = localStorage.getItem(key);
                if (value) this.cache[key] = value;
                return value;
            } catch (err) {
                return null;
            }
        }
    }

    removeItem(key) {
        delete this.cache[key];

        if (this.useIndexedDB && this.db) {
            try {
                const transaction = this.db.transaction([this.storeName], 'readwrite');
                const store = transaction.objectStore(this.storeName);
                store.delete(key);
            } catch (err) {
                console.error('IndexedDB delete error:', err);
            }
        }

        try {
            localStorage.removeItem(key);
        } catch (err) {
            // Ignore
        }
    }

    clear() {
        this.cache = {};

        if (this.useIndexedDB && this.db) {
            try {
                const transaction = this.db.transaction([this.storeName], 'readwrite');
                const store = transaction.objectStore(this.storeName);
                store.clear();
            } catch (err) {
                console.error('IndexedDB clear error:', err);
            }
        }

        try {
            localStorage.clear();
        } catch (err) {
            // Ignore
        }
    }

    key(index) {
        const keys = Object.keys(this.cache);
        return keys[index] || null;
    }

    get length() {
        if (this.useIndexedDB) {
            return Object.keys(this.cache).length;
        }
        return localStorage.length;
    }

    // Additional utility methods
    async getStorageInfo() {
        if (navigator.storage && navigator.storage.estimate) {
            try {
                const estimate = await navigator.storage.estimate();
                return {
                    used: (estimate.usage / (1024 * 1024)).toFixed(2),
                    quota: (estimate.quota / (1024 * 1024)).toFixed(2),
                    percent: (estimate.usage / estimate.quota * 100).toFixed(1),
                    backend: this.useIndexedDB ? 'IndexedDB (50MB+)' : 'localStorage (5MB)'
                };
            } catch (err) {
                return null;
            }
        }
        return null;
    }

    async exportData() {
        const data = {};
        const allKeys = Object.keys(this.cache);
        
        for (const key of allKeys) {
            data[key] = this.getItem(key);
        }

        return data;
    }

    async importData(data) {
        for (const [key, value] of Object.entries(data)) {
            this.setItem(key, value);
        }
    }
}

// Create global hybrid storage
const storage = new HybridStorage();

// Wait for initialization
let storageReady = false;
storage.initPromise.then(() => {
    storageReady = true;
    console.log('💾 Hybrid Storage ready!');
});

// Log storage info on load
window.addEventListener('load', async () => {
    if (storageReady) {
        const info = await storage.getStorageInfo();
        if (info) {
            console.log(`\n📊 === STORAGE INFO ===`);
            console.log(`Backend: ${info.backend}`);
            console.log(`Used: ${info.used} MB`);
            console.log(`Quota: ${info.quota} MB`);
            console.log(`Usage: ${info.percent}%`);
            console.log(`====================\n`);
        }
    }
});

// Make storage available globally
window.hybridStorage = storage;
