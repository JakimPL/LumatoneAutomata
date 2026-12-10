// @ts-check

import { PLUCK_PATCH, SOFT_PLUCK_PATCH } from "./synth/patches.js";

/** @typedef {import("../messages.js").MessageKey} MessageKey */
/** @typedef {import("./synth/patch.js").SynthPatch} SynthPatch */

/** @typedef {"keys" | "plucked" | "mallets" | "synth"} InstrumentFamily */

/**
 * @typedef {"piano" | "harp" | "pizzicato" | "music-box" | "vibraphone" | "pluck" | "soft-pluck"} InstrumentId
 */

/**
 * Recordings kept in a folder of the samples directory.
 * @typedef {Object} SampledSource
 * @property {"samples"} kind
 * @property {string} folder Folder name inside the samples directory; it holds a manifest.json.
 * @property {number} space Share of the sound sent to the room reverb, from 0 to 1; dry studio recordings take more.
 */

/**
 * A sound the browser synthesizes as it plays.
 * @typedef {Object} SynthesizedSource
 * @property {"synth"} kind
 * @property {SynthPatch} patch
 */

/**
 * One sound a person can choose.
 * @typedef {Object} Instrument
 * @property {InstrumentId} id
 * @property {MessageKey} name
 * @property {InstrumentFamily} family
 * @property {SampledSource | SynthesizedSource} source
 */

/**
 * @param {InstrumentId} id
 * @param {MessageKey} name
 * @param {InstrumentFamily} family
 * @param {number} space Share of the sound sent to the room reverb, from 0 to 1.
 * @returns {Instrument} An instrument recorded into the folder named after it.
 */
function sampled(id, name, family, space) {
    return { id, name, family, source: { kind: "samples", folder: id, space } };
}

/**
 * @param {InstrumentId} id
 * @param {MessageKey} name
 * @param {SynthPatch} patch
 * @returns {Instrument}
 */
function synthesized(id, name, patch) {
    return { id, name, family: "synth", source: { kind: "synth", patch } };
}

/** @type {readonly InstrumentFamily[]} */
export const INSTRUMENT_FAMILIES = Object.freeze(["keys", "plucked", "mallets", "synth"]);

/** @type {readonly Instrument[]} */
export const INSTRUMENTS = Object.freeze([
    sampled("piano", "instrument.piano", "keys", 0.2),
    sampled("harp", "instrument.harp", "plucked", 0.25),
    sampled("pizzicato", "instrument.pizzicato", "plucked", 0.35),
    sampled("music-box", "instrument.musicBox", "mallets", 0),
    sampled("vibraphone", "instrument.vibraphone", "mallets", 0.3),
    synthesized("pluck", "instrument.pluck", PLUCK_PATCH),
    synthesized("soft-pluck", "instrument.softPluck", SOFT_PLUCK_PATCH),
]);

/** @type {readonly InstrumentId[]} */
export const INSTRUMENT_IDS = Object.freeze(INSTRUMENTS.map((instrument) => instrument.id));

/**
 * @param {InstrumentId} id
 * @returns {Instrument}
 */
export function getInstrument(id) {
    const instrument = INSTRUMENTS.find((candidate) => candidate.id === id);
    if (instrument === undefined) {
        throw new RangeError(`Unknown instrument ${id}.`);
    }
    return instrument;
}

/**
 * @param {unknown} value
 * @returns {value is InstrumentId}
 */
export function isInstrumentId(value) {
    return INSTRUMENT_IDS.some((id) => id === value);
}
