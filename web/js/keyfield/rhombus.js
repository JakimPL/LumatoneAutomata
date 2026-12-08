// @ts-check

/** @typedef {import("./keyfield.js").AxialCell} AxialCell */

/**
 * Lists the keys of a rhombus with the given number of rows and columns.
 * @param {number} rows
 * @param {number} columns
 * @returns {AxialCell[]}
 */
export function createRhombusCells(rows, columns) {
    /** @type {AxialCell[]} */
    const cells = [];
    for (let row = 0; row < rows; row += 1) {
        for (let column = 0; column < columns; column += 1) {
            cells.push({ row, column });
        }
    }
    return cells;
}
