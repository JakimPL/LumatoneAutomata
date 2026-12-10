// @ts-check

const STORAGE_FAILURES = new Set(["SecurityError", "QuotaExceededError", "InvalidAccessError"]);

/**
 * @param {unknown} error
 * @returns {error is DOMException} Whether the error tells that the browser refused to use its storage.
 */
function isStorageFailure(error) {
    return error instanceof DOMException && STORAGE_FAILURES.has(error.name);
}

/**
 * @param {string} text
 * @returns {unknown} The parsed text, or null when it is not JSON.
 */
function parseStored(text) {
    try {
        return JSON.parse(text);
    } catch (error) {
        if (!(error instanceof SyntaxError)) {
            throw error;
        }
        return null;
    }
}

/**
 * Reads a value the page stored on an earlier visit.
 * @param {() => Storage} openStorage Returns the storage; browsers that block storage throw a SecurityError here.
 * @param {string} key
 * @returns {{ found: false } | { found: true, value: unknown }}
 *   The parsed value, which is null when the text is not JSON; nothing is found when no value was stored or the
 *   browser keeps no storage.
 */
export function readStoredValue(openStorage, key) {
    let text;
    try {
        text = openStorage().getItem(key);
    } catch (error) {
        if (!isStorageFailure(error)) {
            throw error;
        }
        return { found: false };
    }
    return text === null ? { found: false } : { found: true, value: parseStored(text) };
}

/**
 * Stores a value for later visits; it lasts for this visit only when storage is blocked.
 * @param {() => Storage} openStorage Returns the storage; browsers that block storage throw a SecurityError here.
 * @param {string} key
 * @param {unknown} value Any value JSON can hold.
 * @param {string} subject What the value holds, for the warning written when storing fails.
 * @returns {void}
 */
export function writeStoredValue(openStorage, key, value, subject) {
    const text = JSON.stringify(value);
    try {
        openStorage().setItem(key, text);
    } catch (error) {
        if (!isStorageFailure(error)) {
            throw error;
        }
        console.warn(`${subject} were not saved: ${error.name}`);
    }
}
