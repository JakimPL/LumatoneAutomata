// @ts-check

/** @typedef {import("./keyfield.js").AxialCell} AxialCell */

const SECTION_COUNT = 5;
const SECTION_ROW_LENGTHS = [2, 5, 6, 6, 6, 6, 6, 6, 6, 5, 2];
const SECTION_FIRST_COLUMN_OFFSETS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 4];
const SECTION_COLUMN_STEP = 6;
const SECTION_ROW_STEP = 2;

export const LUMATONE_TILT = Math.atan2((SECTION_ROW_STEP * Math.sqrt(3)) / 2, SECTION_COLUMN_STEP);

/**
 * Lists the 280 keys of a Lumatone: five 56-key sections, each shifted six
 * keys along the row and two rows down from the previous one. Columns start
 * at zero.
 * @returns {AxialCell[]}
 */
export function createLumatoneCells() {
    /** @type {AxialCell[]} */
    const cells = [];
    for (let section = 0; section < SECTION_COUNT; section += 1) {
        SECTION_ROW_LENGTHS.forEach((rowLength, sectionRow) => {
            const row = sectionRow + section * SECTION_ROW_STEP;
            const firstColumn =
                SECTION_FIRST_COLUMN_OFFSETS[sectionRow] + section * SECTION_COLUMN_STEP - Math.floor(row / 2);
            for (let position = 0; position < rowLength; position += 1) {
                cells.push({ row, column: firstColumn + position });
            }
        });
    }
    const lowestColumn = Math.min(...cells.map((cell) => cell.column));
    return cells.map((cell) => ({ row: cell.row, column: cell.column - lowestColumn }));
}
