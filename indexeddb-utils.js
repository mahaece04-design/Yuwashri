/**
 * IndexedDB Wrapper - localStorage compatible API with 50MB+ capacity
 * Automatically migrates data from localStorage to IndexedDB
 * Usage: Same as localStorage! idb.setItem(), idb.getItem(), etc.
 */

class IndexedDBManager {
    constructor(dbName = 'YuvaBlockchain', dbVersion = 1) {
        this.dbName = dbName;
        this.dbVersion = dbVersion;
        this.db = null;
        this.storeName = 'data';
        this.initialized = false;
    }

    /**
     * Initialize the database - creates object store if needed
     */
    async init() {
        if (this.initialized && this.db) return;

        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);

            request.onerror = () => {
                console.error('IndexedDB failed to open:', request.error);
                reject(request.error);
            };

            request.onsuccess = () => {
                this.db = request.result;
                this.initialized = true;
                console.log('✅ IndexedDB initialized successfully');
                console.log(`📊 Estimated storage: 50MB+ available`);
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                console.log('Creating IndexedDB object store...');
                
                if (!db.objectStoreNames.contains(this.storeName)) {
                    db.createObjectStore(this.storeName);
                    console.log('Object store created');
                }
            };
        });
    }

    /**
     * Get value from IndexedDB (localStorage compatible)
     */
    async getItem(key) {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            try {
                const transaction = this.db.transaction([this.storeName], 'readonly');
                const store = transaction.objectStore(this.storeName);
                const request = store.get(key);

                request.onsuccess = () => {
                    resolve(request.result !== undefined ? request.result : null);
                };

                request.onerror = () => {
                    console.error('Error retrieving item:', request.error);
                    reject(request.error);
                };
            } catch (err) {
                console.error('Transaction error:', err);
                reject(err);
            }
        });
    }

    /**
     * Set value in IndexedDB (localStorage compatible)
     */
    async setItem(key, value) {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            try {
                const transaction = this.db.transaction([this.storeName], 'readwrite');
                const store = transaction.objectStore(this.storeName);
                const request = store.put(value, key);

                request.onsuccess = () => {
                    resolve();
                };

                request.onerror = () => {
                    console.error('Error setting item:', request.error);
                    reject(request.error);
                };
            } catch (err) {
                console.error('Transaction error:', err);
                reject(err);
            }
        });
    }

    /**
     * Remove item from IndexedDB (localStorage compatible)
     */
    async removeItem(key) {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            try {
                const transaction = this.db.transaction([this.storeName], 'readwrite');
                const store = transaction.objectStore(this.storeName);
                const request = store.delete(key);

                request.onsuccess = () => {
                    resolve();
                };

                request.onerror = () => {
                    reject(request.error);
                };
            } catch (err) {
                reject(err);
            }
        });
    }

    /**
     * Clear all data from IndexedDB (localStorage compatible)
     */
    async clear() {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            try {
                const transaction = this.db.transaction([this.storeName], 'readwrite');
                const store = transaction.objectStore(this.storeName);
                const request = store.clear();

                request.onsuccess = () => {
                    console.log('✅ IndexedDB cleared');
                    resolve();
                };

                request.onerror = () => {
                    reject(request.error);
                };
            } catch (err) {
                reject(err);
            }
        });
    }

    /**
     * Get all keys from IndexedDB
     */
    async keys() {
        if (!this.db) await this.init();

        return new Promise((resolve, reject) => {
            try {
                const transaction = this.db.transaction([this.storeName], 'readonly');
                const store = transaction.objectStore(this.storeName);
                const request = store.getAllKeys();

                request.onsuccess = () => {
                    resolve(request.result || []);
                };

                request.onerror = () => {
                    reject(request.error);
                };
            } catch (err) {
                reject(err);
            }
        });
    }

    /**
     * Get database size estimate
     */
    async getStorageSize() {
        if (navigator.storage && navigator.storage.estimate) {
            try {
                const estimate = await navigator.storage.estimate();
                const usedMB = (estimate.usage / (1024 * 1024)).toFixed(2);
                const quotaMB = (estimate.quota / (1024 * 1024)).toFixed(2);
                
                console.log(`📊 Storage: ${usedMB} MB / ${quotaMB} MB used`);
                return {
                    used: estimate.usage,
                    usedMB: usedMB,
                    quota: estimate.quota,
                    quotaMB: quotaMB,
                    percent: (estimate.usage / estimate.quota * 100).toFixed(1)
                };
            } catch (err) {
                console.error('Error getting storage estimate:', err);
                return null;
            }
        }
        return null;
    }

    /**
     * Migrate data from localStorage to IndexedDB
     */
    async migrateFromLocalStorage() {
        console.log('🔄 Starting migration from localStorage to IndexedDB...');
        
        if (!this.db) await this.init();

        let migratedCount = 0;
        
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            const value = localStorage.getItem(key);
            
            try {
                await this.setItem(key, value);
                migratedCount++;
            } catch (err) {
                console.error(`Failed to migrate key "${key}":`, err);
            }
        }

        console.log(`✅ Migration complete! Migrated ${migratedCount} keys`);
        return migratedCount;
    }

    /**
     * Export all data as JSON
     */
    async exportAll() {
        if (!this.db) await this.init();

        const allKeys = await this.keys();
        const data = {};

        for (const key of allKeys) {
            data[key] = await this.getItem(key);
        }

        return data;
    }

    /**
     * Import data from JSON
     */
    async importData(data) {
        if (!this.db) await this.init();

        for (const [key, value] of Object.entries(data)) {
            await this.setItem(key, value);
        }

        console.log(`✅ Imported ${Object.keys(data).length} keys`);
    }

    /**
     * Check if IndexedDB is available and working
     */
    static isSupported() {
        return !!(
            window.indexedDB ||
            window.mozIndexedDB ||
            window.webkitIndexedDB ||
            window.msIndexedDB
        );
    }
}

// Create global instance
const idb = new IndexedDBManager('YuvaBlockchain', 1);

// Auto-initialize on page load
document.addEventListener('DOMContentLoaded', async () => {
    if (IndexedDBManager.isSupported()) {
        try {
            await idb.init();
            
            // Check if we need to migrate
            const hasLocalStorageData = localStorage.length > 0;
            const idbKeys = await idb.keys();
            
            if (hasLocalStorageData && idbKeys.length === 0) {
                console.log('📦 Detected localStorage data, migrating to IndexedDB...');
                await idb.migrateFromLocalStorage();
                console.log('✅ Migration complete! You can now delete localStorage data.');
            }
        } catch (err) {
            console.error('Failed to initialize IndexedDB:', err);
        }
    } else {
        console.warn('⚠️ IndexedDB is not supported in this browser');
    }
});

// Log available storage
setTimeout(async () => {
    const size = await idb.getStorageSize();
    if (size) {
        console.log(`\n📊 === STORAGE INFO ===`);
        console.log(`Used: ${size.usedMB} MB`);
        console.log(`Available: ${size.quotaMB} MB`);
        console.log(`Usage: ${size.percent}%`);
        console.log(`====================\n`);
    }
}, 1000);

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { idb, IndexedDBManager };
}
