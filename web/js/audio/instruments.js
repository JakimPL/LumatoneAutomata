// @ts-check

import { GLASS_PATCH, PLUCK_PATCH, SOFT_PLUCK_PATCH } from "./synth/patches.js";

/** @typedef {import("../messages.js").MessageKey} MessageKey */
/** @typedef {import("./synth/patch.js").SynthPatch} SynthPatch */

/** @typedef {"keys" | "plucked" | "mallets" | "synth"} InstrumentFamily */

/**
 * @typedef {"piano" | "electric-piano" | "harp" | "nylon-guitar" | "koto" | "pizzicato" | "music-box" | "kalimba"
 *   | "vibraphone" | "marimba" | "celesta" | "pluck" | "soft-pluck" | "glass"} InstrumentId
 */

/**
 * Recordings kept in a folder of the samples directory.
 * @typedef {Object} SampledSource
 * @property {"samples"} kind
 * @property {string} folder Folder name inside the samples directory; it holds a manifest.json.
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
 * @returns {Instrument} An instrument recorded into the folder named after it.
 */
function sampled(id, name, family) {
    return { id, name, family, source: { kind: "samples", folder: id } };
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
    sampled("piano", "instrument.piano", "keys"),
    sampled("electric-piano", "instrument.electricPiano", "keys"),
    sampled("harp", "instrument.harp", "plucked"),
    sampled("nylon-guitar", "instrument.nylonGuitar", "plucked"),
    sampled("koto", "instrument.koto", "plucked"),
    sampled("pizzicato", "instrument.pizzicato", "plucked"),
    sampled("music-box", "instrument.musicBox", "mallets"),
    sampled("kalimba", "instrument.kalimba", "mallets"),
    sampled("vibraphone", "instrument.vibraphone", "mallets"),
    sampled("marimba", "instrument.marimba", "mallets"),
    sampled("celesta", "instrument.celesta", "mallets"),
    synthesized("pluck", "instrument.pluck", PLUCK_PATCH),
    synthesized("soft-pluck", "instrument.softPluck", SOFT_PLUCK_PATCH),
    synthesized("glass", "instrument.glass", GLASS_PATCH),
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
