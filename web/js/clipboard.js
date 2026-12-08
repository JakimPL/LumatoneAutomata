// @ts-check

/**
 * Places text on the clipboard.
 * @param {string} text
 * @returns {Promise<boolean>} False when the browser refuses clipboard access.
 */
export async function copyText(text) {
    if (navigator.clipboard === undefined) {
        return false;
    }
    try {
        await navigator.clipboard.writeText(text);
    } catch (error) {
        if (error instanceof DOMException) {
            return false;
        }
        throw error;
    }
    return true;
}
