// @ts-check

/** @typedef {import("../keyfield/keyfield.js").AxialCell} AxialCell */

/**
 * Assigns a MIDI note to every key. A key's scale degree is its column times
 * the first coefficient plus its row times the second; degrees climb through
 * the repeating interval cycle, and the middle degree lands on the center note.
 * @param {AxialCell[]} cells
 * @param {number[]} intervals Semitone steps of the scale, repeated cyclically.
 * @param {[number, number]} coefficients Scale steps per column and per row.
 * @param {number} centerNote
 * @returns {Int16Array} MIDI note per key, in the order of the cells.
 */
export function computeNoteValues(cells, intervals, coefficients, centerNote) {
    const [columnSteps, rowSteps] = coefficients;
    const degrees = cells.map((cell) => cell.column * columnSteps + cell.row * rowSteps);
    const lowestDegree = Math.min(...degrees);
    const highestDegree = Math.max(...degrees);

    /** @type {number[]} */
    const scale = [];
    let total = 0;
    for (let step = 0; step <= highestDegree - lowestDegree; step += 1) {
        total += intervals[step % intervals.length];
        scale.push(total);
    }
    const middle = scale[Math.floor(scale.length / 2)];

    return Int16Array.from(degrees, (degree) => scale[degree - lowestDegree] - middle + centerNote);
}
