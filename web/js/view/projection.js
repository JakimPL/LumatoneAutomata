// @ts-check

/** @typedef {import("../keyfield/keyfield.js").KeyField} KeyField */

/** @typedef {"horizontal" | "vertical"} Orientation */

/**
 * Key positions on screen, in CSS pixels relative to the keybed's corner.
 * @typedef {Object} Projection
 * @property {Orientation} orientation
 * @property {number} spacing Distance between the centers of adjacent keys.
 * @property {number} width
 * @property {number} height
 * @property {Float32Array} centersX
 * @property {Float32Array} centersY
 * @property {number} hexagonRotation
 */

const KEYBED_MARGIN = 0.82;
const ROUNDING_SLACK = 1e-6;
const TOUCH_REACH = 0.62;

/**
 * Measures the keybed in key spacings. The vertical orientation turns the
 * instrument a quarter turn clockwise.
 * @param {KeyField} keyField
 * @param {Orientation} orientation
 * @returns {{ width: number, height: number }}
 */
export function measureKeybed(keyField, orientation) {
    const { bounds } = keyField;
    const along = bounds.maximumX - bounds.minimumX + 2 * KEYBED_MARGIN;
    const across = bounds.maximumY - bounds.minimumY + 2 * KEYBED_MARGIN;
    return orientation === "horizontal" ? { width: along, height: across } : { width: across, height: along };
}

/**
 * Finds the largest key spacing at which the keybed fits the available area.
 * @param {KeyField} keyField
 * @param {Orientation} orientation
 * @param {number} availableWidth
 * @param {number} availableHeight
 * @param {number} largestSpacing
 * @returns {number}
 */
export function fitSpacing(keyField, orientation, availableWidth, availableHeight, largestSpacing) {
    const size = measureKeybed(keyField, orientation);
    return Math.max(0, Math.min(largestSpacing, availableWidth / size.width, availableHeight / size.height));
}

/**
 * Places every key on screen.
 * @param {KeyField} keyField
 * @param {Orientation} orientation
 * @param {number} spacing
 * @returns {Projection}
 */
export function projectKeyField(keyField, orientation, spacing) {
    const { bounds, positionsX, positionsY } = keyField;
    const size = measureKeybed(keyField, orientation);
    const centersX = new Float32Array(positionsX.length);
    const centersY = new Float32Array(positionsX.length);
    for (let index = 0; index < positionsX.length; index += 1) {
        const along = positionsX[index] - bounds.minimumX + KEYBED_MARGIN;
        if (orientation === "horizontal") {
            centersX[index] = along * spacing;
            centersY[index] = (positionsY[index] - bounds.minimumY + KEYBED_MARGIN) * spacing;
        } else {
            centersX[index] = (bounds.maximumY - positionsY[index] + KEYBED_MARGIN) * spacing;
            centersY[index] = along * spacing;
        }
    }
    return {
        orientation,
        spacing,
        // A spacing fitted to whole pixels multiplies back to a hair above them.
        width: Math.ceil(size.width * spacing - ROUNDING_SLACK),
        height: Math.ceil(size.height * spacing - ROUNDING_SLACK),
        centersX,
        centersY,
        hexagonRotation: keyField.hexagonRotation + (orientation === "vertical" ? Math.PI / 2 : 0),
    };
}

/**
 * @param {Projection} projection
 * @param {number} x
 * @param {number} y
 * @returns {number | null} Index of the key under the point.
 */
export function findCellAt(projection, x, y) {
    let nearestCell = null;
    let nearestDistance = (projection.spacing * TOUCH_REACH) ** 2;
    for (let index = 0; index < projection.centersX.length; index += 1) {
        const distance = (projection.centersX[index] - x) ** 2 + (projection.centersY[index] - y) ** 2;
        if (distance < nearestDistance) {
            nearestDistance = distance;
            nearestCell = index;
        }
    }
    return nearestCell;
}
