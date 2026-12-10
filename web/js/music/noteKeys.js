// @ts-check

/**
 * @param {Int16Array} noteValues MIDI note per key.
 * @param {number} note
 * @returns {number[]} The indexes of every key that plays the note.
 */
export function findKeysOfNote(noteValues, note) {
    /** @type {number[]} */
    const keys = [];
    noteValues.forEach((value, index) => {
        if (value === note) {
            keys.push(index);
        }
    });
    return keys;
}

/**
 * @param {Uint8Array} cells One entry per key, 1 for lit.
 * @param {number[]} keys Indexes of keys.
 * @returns {boolean} Whether every one of the keys is lit; true for no keys.
 */
export function isEveryKeyLit(cells, keys) {
    return keys.every((index) => cells[index] === 1);
}
