/**
 * A browser storage kept in memory, which can fail like a blocked or full storage.
 * @typedef {Object} MemoryStorage
 * @property {() => Storage} openStorage Returns the storage, or throws the opening failure.
 * @property {Map<string, string>} items
 * @property {Error | null} openFailure What opening throws, or null when it succeeds.
 * @property {Error | null} writeFailure What writing throws, or null when it succeeds.
 */

/**
 * @returns {MemoryStorage}
 */
export function createMemoryStorage() {
    /** @type {Map<string, string>} */
    const items = new Map();
    /** @type {Storage} */
    const storage = {
        get length() {
            return items.size;
        },
        clear() {
            items.clear();
        },
        getItem(key) {
            return items.get(key) ?? null;
        },
        key(index) {
            return [...items.keys()][index] ?? null;
        },
        removeItem(key) {
            items.delete(key);
        },
        setItem(key, value) {
            if (memory.writeFailure !== null) {
                throw memory.writeFailure;
            }
            items.set(key, value);
        },
    };
    /** @type {MemoryStorage} */
    const memory = {
        items,
        openFailure: null,
        writeFailure: null,
        openStorage() {
            if (memory.openFailure !== null) {
                throw memory.openFailure;
            }
            return storage;
        },
    };
    return memory;
}
