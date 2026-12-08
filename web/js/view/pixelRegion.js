// @ts-check

/**
 * A rectangle on a canvas, in device pixels, with whole-number edges.
 * @typedef {Object} PixelRect
 * @property {number} left
 * @property {number} top
 * @property {number} right
 * @property {number} bottom
 */

const LARGEST_RECT_COUNT = 40;

/**
 * @param {number} centerX Center in CSS pixels.
 * @param {number} centerY
 * @param {number} size Side length in CSS pixels.
 * @param {number} pixelRatio
 * @returns {PixelRect} The smallest pixel rectangle that holds the square.
 */
export function squareAround(centerX, centerY, size, pixelRatio) {
    return {
        left: Math.floor((centerX - size / 2) * pixelRatio),
        top: Math.floor((centerY - size / 2) * pixelRatio),
        right: Math.ceil((centerX + size / 2) * pixelRatio),
        bottom: Math.ceil((centerY + size / 2) * pixelRatio),
    };
}

/**
 * @param {PixelRect[]} rects At least one rectangle.
 * @returns {PixelRect} The smallest rectangle that holds them all.
 */
export function boundsOf(rects) {
    return {
        left: Math.min(...rects.map((rect) => rect.left)),
        top: Math.min(...rects.map((rect) => rect.top)),
        right: Math.max(...rects.map((rect) => rect.right)),
        bottom: Math.max(...rects.map((rect) => rect.bottom)),
    };
}

/**
 * Joins two lists of rectangles into one area. A long list becomes its
 * bounding rectangle, which keeps clipping cheap.
 * @param {PixelRect[]} first
 * @param {PixelRect[]} second
 * @returns {PixelRect[]}
 */
export function joinRects(first, second) {
    const joined = [...first, ...second];
    return joined.length > LARGEST_RECT_COUNT ? [boundsOf(joined)] : joined;
}

/**
 * @param {PixelRect} first
 * @param {PixelRect} second
 * @returns {boolean}
 */
export function rectsOverlap(first, second) {
    return first.left < second.right && second.left < first.right && first.top < second.bottom && second.top < first.bottom;
}

/**
 * Limits drawing to the rectangles until the context is restored. Leaves the
 * context with a transform of one unit per device pixel.
 * @param {CanvasRenderingContext2D} context
 * @param {PixelRect[]} rects
 * @returns {void}
 */
export function clipToRects(context, rects) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.beginPath();
    for (const rect of rects) {
        context.rect(rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top);
    }
    context.clip();
}
