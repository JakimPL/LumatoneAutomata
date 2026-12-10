// @ts-check

import { INSTRUMENT_IDS } from "../audio/instruments.js";
import {
    DataFormatError,
    readChoice,
    readInteger,
    readList,
    readNumber,
    readObject,
    readString,
} from "../validation/readers.js";

/**
 * @typedef {Object} LumatoneFieldDefinition
 * @property {"lumatone"} type
 * @property {[number, number]} coefficients
 */

/**
 * @typedef {Object} RhombusFieldDefinition
 * @property {"rhombus"} type
 * @property {number} rows
 * @property {number} columns
 * @property {[number, number]} coefficients
 */

/** @typedef {LumatoneFieldDefinition | RhombusFieldDefinition} KeyFieldDefinition */

/** @typedef {import("../audio/instruments.js").InstrumentId} InstrumentId */

/** @typedef {"random" | "empty"} StartPattern */

/** @typedef {"auto" | "always" | "never"} NoteLabelMode */

/**
 * @typedef {Object} AppConfig
 * @property {string} activeKeyField
 * @property {Record<string, KeyFieldDefinition>} keyFields
 * @property {string} rule
 * @property {number[]} intervals
 * @property {number} centerNote
 * @property {number} randomDensity
 * @property {number} tempo
 * @property {number} arpeggio Share of the beat a chord's notes spread over, from 0 to 1.
 * @property {string} samplesDirectory
 *   Folder of the recordings, relative to the configuration file and ending with a slash; it holds one folder per
 *   sampled instrument.
 * @property {InstrumentId} instrument The sound a first visit starts with.
 * @property {number} historyLimit
 * @property {StartPattern} startPattern
 * @property {NoteLabelMode} noteLabels
 * @property {number} standbyBrightness
 * @property {string[]} pitchClassColors
 */

const PITCH_CLASS_COUNT = 12;
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
/** @type {readonly StartPattern[]} */
const START_PATTERNS = ["random", "empty"];
/** @type {readonly NoteLabelMode[]} */
const NOTE_LABEL_MODES = ["auto", "always", "never"];

export class ConfigError extends Error {}

/**
 * @param {unknown} value
 * @param {string} path
 * @returns {[number, number]}
 */
function readCoefficients(value, path) {
    const list = readList(value, path);
    if (list.length !== 2) {
        throw new DataFormatError(`${path} must hold exactly two whole numbers.`);
    }
    return [readInteger(list[0], `${path}[0]`, -12, 12), readInteger(list[1], `${path}[1]`, -12, 12)];
}

/**
 * @param {unknown} value
 * @param {string} path
 * @returns {KeyFieldDefinition}
 */
function readKeyFieldDefinition(value, path) {
    const definition = readObject(value, path);
    const type = readChoice(definition.type, `${path}.type`, /** @type {const} */ (["lumatone", "rhombus"]));
    const coefficients = readCoefficients(definition.coefficients, `${path}.coefficients`);
    if (type === "lumatone") {
        return { type, coefficients };
    }
    return {
        type,
        rows: readInteger(definition.rows, `${path}.rows`, 1, 40),
        columns: readInteger(definition.columns, `${path}.columns`, 1, 40),
        coefficients,
    };
}

/**
 * @param {unknown} value
 * @param {string} path
 * @returns {string} A relative folder location that ends with a slash.
 */
function readDirectory(value, path) {
    const text = readString(value, path);
    if (!text.endsWith("/")) {
        throw new DataFormatError(`${path} must end with a slash.`);
    }
    return text;
}

/**
 * Validates the contents of the configuration file.
 * @param {unknown} raw
 * @returns {AppConfig}
 * @throws {DataFormatError} When a value is missing or has an unexpected type or range.
 */
export function parseConfig(raw) {
    const source = readObject(raw, "config");
    const keyFieldSources = readObject(source.keyFields, "keyFields");
    /** @type {Record<string, KeyFieldDefinition>} */
    const keyFields = {};
    for (const [name, definition] of Object.entries(keyFieldSources)) {
        keyFields[name] = readKeyFieldDefinition(definition, `keyFields.${name}`);
    }
    const activeKeyField = readString(source.activeKeyField, "activeKeyField");
    if (!(activeKeyField in keyFields)) {
        throw new DataFormatError(`activeKeyField "${activeKeyField}" must name an entry of keyFields.`);
    }
    const pitchClassColors = readList(source.pitchClassColors, "pitchClassColors").map((color, index) => {
        const text = readString(color, `pitchClassColors[${index}]`);
        if (!HEX_COLOR_PATTERN.test(text)) {
            throw new DataFormatError(`pitchClassColors[${index}] must look like #rrggbb.`);
        }
        return text;
    });
    if (pitchClassColors.length !== PITCH_CLASS_COUNT) {
        throw new DataFormatError(`pitchClassColors must hold ${PITCH_CLASS_COUNT} colors.`);
    }
    return {
        activeKeyField,
        keyFields,
        rule: readString(source.rule, "rule"),
        intervals: readList(source.intervals, "intervals").map((interval, index) =>
            readInteger(interval, `intervals[${index}]`, 1, 12),
        ),
        centerNote: readInteger(source.centerNote, "centerNote", 0, 127),
        randomDensity: readNumber(source.randomDensity, "randomDensity", 0, 1),
        tempo: readInteger(source.tempo, "tempo", 30, 300),
        arpeggio: readNumber(source.arpeggio, "arpeggio", 0, 1),
        samplesDirectory: readDirectory(source.samplesDirectory, "samplesDirectory"),
        instrument: readChoice(source.instrument, "instrument", INSTRUMENT_IDS),
        historyLimit: readInteger(source.historyLimit, "historyLimit", 1, 100000),
        startPattern: readChoice(source.startPattern, "startPattern", START_PATTERNS),
        noteLabels: readChoice(source.noteLabels, "noteLabels", NOTE_LABEL_MODES),
        standbyBrightness: readNumber(source.standbyBrightness, "standbyBrightness", 0, 1),
        pitchClassColors,
    };
}

/**
 * Loads and validates the configuration file.
 * @param {URL} url
 * @returns {Promise<AppConfig>}
 * @throws {ConfigError} When the file is unreachable.
 * @throws {DataFormatError} When its contents are invalid.
 */
export async function loadConfig(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new ConfigError(`Could not load ${url.pathname} (HTTP ${response.status}).`);
    }
    return parseConfig(await response.json());
}
