// @ts-check

export class DataFormatError extends Error {}

/**
 * @param {unknown} value
 * @param {string} path Name of the value, used in the error message.
 * @returns {Record<string, unknown>}
 * @throws {DataFormatError} When the value is anything other than a plain object.
 */
export function readObject(value, path) {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        throw new DataFormatError(`${path} must be an object.`);
    }
    return /** @type {Record<string, unknown>} */ (value);
}

/**
 * @param {unknown} value
 * @param {string} path
 * @returns {string}
 * @throws {DataFormatError} When the value is anything other than a non-empty string.
 */
export function readString(value, path) {
    if (typeof value !== "string" || value.length === 0) {
        throw new DataFormatError(`${path} must be a non-empty string.`);
    }
    return value;
}

/**
 * @param {unknown} value
 * @param {string} path
 * @param {number} minimum
 * @param {number} maximum
 * @returns {number}
 * @throws {DataFormatError} When the value is anything other than a number in the range.
 */
export function readNumber(value, path, minimum, maximum) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < minimum || value > maximum) {
        throw new DataFormatError(`${path} must be a number from ${minimum} to ${maximum}.`);
    }
    return value;
}

/**
 * @param {unknown} value
 * @param {string} path
 * @param {number} minimum
 * @param {number} maximum
 * @returns {number}
 * @throws {DataFormatError} When the value is anything other than a whole number in the range.
 */
export function readInteger(value, path, minimum, maximum) {
    const number = readNumber(value, path, minimum, maximum);
    if (!Number.isInteger(number)) {
        throw new DataFormatError(`${path} must be a whole number.`);
    }
    return number;
}

/**
 * @param {unknown} value
 * @param {string} path
 * @returns {unknown[]}
 * @throws {DataFormatError} When the value is anything other than a non-empty list.
 */
export function readList(value, path) {
    if (!Array.isArray(value) || value.length === 0) {
        throw new DataFormatError(`${path} must be a non-empty list.`);
    }
    return value;
}

/**
 * @template {string} Choice
 * @param {unknown} value
 * @param {string} path
 * @param {readonly Choice[]} choices
 * @returns {Choice}
 * @throws {DataFormatError} When the value is absent from the choices.
 */
export function readChoice(value, path, choices) {
    const choice = choices.find((candidate) => candidate === value);
    if (choice === undefined) {
        throw new DataFormatError(`${path} must be one of: ${choices.join(", ")}.`);
    }
    return choice;
}
