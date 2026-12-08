// @ts-check

/** @typedef {[number, number, number]} RgbColor */

/** @type {RgbColor} */
export const WHITE = [255, 255, 255];
/** @type {RgbColor} */
export const BLACK = [0, 0, 0];

/**
 * @param {string} hex Color written as #rrggbb.
 * @returns {RgbColor}
 */
export function parseHexColor(hex) {
    const value = Number.parseInt(hex.trim().slice(1), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/**
 * @param {RgbColor} first
 * @param {RgbColor} second
 * @param {number} amount Share of the second color, from 0 to 1.
 * @returns {RgbColor}
 */
export function mixColors(first, second, amount) {
    return [
        first[0] + (second[0] - first[0]) * amount,
        first[1] + (second[1] - first[1]) * amount,
        first[2] + (second[2] - first[2]) * amount,
    ];
}

/**
 * @param {RgbColor} color
 * @param {number} alpha
 * @returns {string} CSS color.
 */
export function toCssColor(color, alpha) {
    return `rgba(${Math.round(color[0])}, ${Math.round(color[1])}, ${Math.round(color[2])}, ${alpha})`;
}
