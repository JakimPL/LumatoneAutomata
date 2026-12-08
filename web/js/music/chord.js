// @ts-check

import { isPlayableNote } from "./noteNames.js";

/**
 * The part one lit key plays in a chord.
 * @typedef {Object} ChordKey
 * @property {number} cell Index of the key.
 * @property {number} note MIDI note.
 * @property {number} delaySeconds Time from the start of the chord to this key's note.
 */

const POSITION_STEPS_PER_SPACING = 1e6;

/**
 * Orders keys from the left end of the instrument to its right end. Keys at
 * the same distance along the instrument go from the far row to the near one.
 * @param {number[]} cells Indexes of keys.
 * @param {Float64Array} positionsX
 * @param {Float64Array} positionsY
 * @returns {number[]}
 */
export function orderLeftToRight(cells, positionsX, positionsY) {
    /**
     * @param {number} position
     * @returns {number}
     */
    const snap = (position) => Math.round(position * POSITION_STEPS_PER_SPACING);
    return [...cells].sort(
        (first, second) =>
            snap(positionsX[first]) - snap(positionsX[second]) || snap(positionsY[first]) - snap(positionsY[second]),
    );
}

/**
 * Turns the lit keys into a chord. With a span of zero the keys sound
 * together; with a longer span they follow each other from left to right at
 * even intervals that fill the span.
 * @param {Uint8Array} cells One entry per key, 1 for lit.
 * @param {Int16Array} noteValues MIDI note per key.
 * @param {Float64Array} positionsX
 * @param {Float64Array} positionsY
 * @param {number} spanSeconds
 * @returns {ChordKey[]} The lit keys with a playable note, in playing order.
 */
export function arrangeChord(cells, noteValues, positionsX, positionsY, spanSeconds) {
    /** @type {number[]} */
    const sounding = [];
    cells.forEach((value, index) => {
        if (value === 1 && isPlayableNote(noteValues[index])) {
            sounding.push(index);
        }
    });
    return orderLeftToRight(sounding, positionsX, positionsY).map((cell, place) => ({
        cell,
        note: noteValues[cell],
        delaySeconds: (place * spanSeconds) / sounding.length,
    }));
}

/**
 * Keeps one entry of every group of keys that strike the same note at the
 * same moment, so the note sounds once.
 * @param {ChordKey[]} keys
 * @returns {ChordKey[]}
 */
export function mergeUnisons(keys) {
    /** @type {Set<string>} */
    const struck = new Set();
    return keys.filter((key) => {
        const identity = `${key.note}@${key.delaySeconds}`;
        if (struck.has(identity)) {
            return false;
        }
        struck.add(identity);
        return true;
    });
}
