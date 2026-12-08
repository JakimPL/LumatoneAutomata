// @ts-check

/**
 * @typedef {Object} AxialCell
 * @property {number} row
 * @property {number} column
 */

/**
 * @typedef {Object} FieldBounds
 * @property {number} minimumX
 * @property {number} maximumX
 * @property {number} minimumY
 * @property {number} maximumY
 */

/**
 * A set of hexagonal keys. Positions are measured in key spacings in the
 * instrument's own frame, with x running along the instrument and y pointing
 * toward the player.
 * @typedef {Object} KeyField
 * @property {string} type
 * @property {AxialCell[]} cells Keys in row-major order.
 * @property {Float64Array} positionsX
 * @property {Float64Array} positionsY
 * @property {number} hexagonRotation Rotation of each pointy-top hexagon, in radians.
 * @property {number[][]} neighbors Indexes of the adjacent keys of every key.
 * @property {FieldBounds} bounds
 */

const ROW_HEIGHT = Math.sqrt(3) / 2;

/** @type {readonly (readonly [number, number])[]} */
const NEIGHBOR_DIRECTIONS = [
    [-1, 0],
    [-1, 1],
    [0, -1],
    [0, 1],
    [1, -1],
    [1, 0],
];

/**
 * @param {AxialCell} cell
 * @returns {string}
 */
function cellKey(cell) {
    return `${cell.row},${cell.column}`;
}

/**
 * Builds a key field from axial cell coordinates.
 * @param {string} type
 * @param {AxialCell[]} cells
 * @param {number} tilt Angle in radians by which key rows rise to the right.
 * @returns {KeyField}
 */
export function buildKeyField(type, cells, tilt) {
    const orderedCells = [...cells].sort(
        (first, second) => first.row - second.row || first.column - second.column,
    );
    /** @type {Map<string, number>} */
    const indexByCell = new Map();
    orderedCells.forEach((cell, index) => indexByCell.set(cellKey(cell), index));

    const positionsX = new Float64Array(orderedCells.length);
    const positionsY = new Float64Array(orderedCells.length);
    const cosine = Math.cos(tilt);
    const sine = Math.sin(tilt);
    orderedCells.forEach((cell, index) => {
        const skewedX = cell.column + cell.row / 2;
        const skewedY = cell.row * ROW_HEIGHT;
        positionsX[index] = skewedX * cosine + skewedY * sine;
        positionsY[index] = -skewedX * sine + skewedY * cosine;
    });

    const neighbors = orderedCells.map((cell) => {
        /** @type {number[]} */
        const adjacent = [];
        for (const [rowStep, columnStep] of NEIGHBOR_DIRECTIONS) {
            const index = indexByCell.get(cellKey({ row: cell.row + rowStep, column: cell.column + columnStep }));
            if (index !== undefined) {
                adjacent.push(index);
            }
        }
        return adjacent;
    });

    return {
        type,
        cells: orderedCells,
        positionsX,
        positionsY,
        hexagonRotation: -tilt,
        neighbors,
        bounds: {
            minimumX: Math.min(...positionsX),
            maximumX: Math.max(...positionsX),
            minimumY: Math.min(...positionsY),
            maximumY: Math.max(...positionsY),
        },
    };
}
