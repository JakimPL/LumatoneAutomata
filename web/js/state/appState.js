// @ts-check

import { createRandomCells } from "../automaton/grid.js";
import { computeNoteValues } from "../music/layout.js";

/** @typedef {import("../config/loader.js").AppConfig} AppConfig */
/** @typedef {import("../keyfield/keyfield.js").KeyField} KeyField */

/** @typedef {"piano" | "synth"} SoundSource */

/**
 * Values a person can change in the settings panel and with the tempo buttons.
 * @typedef {Object} Settings
 * @property {string} rule
 * @property {number[]} intervals
 * @property {[number, number]} coefficients
 * @property {number} randomDensity
 * @property {number} tempo Beats per minute.
 * @property {number} arpeggio Share of the beat a chord's notes spread over, from 0 to 1.
 */

/**
 * A chord on its way to the listener.
 * @typedef {Object} PlayedChord
 * @property {number[]} cells Keys that sound, in playing order.
 * @property {number[]} delaysSeconds Time from the start of the chord to each key's note.
 * @property {number} startsInSeconds Time from the moment of scheduling until the start of the chord is heard.
 * @property {boolean} interrupts Whether the chord takes over from earlier chords whose notes are still due.
 */

/**
 * @typedef {Object} AppState
 * @property {Settings} settings
 * @property {Uint8Array} cells One entry per key, 1 for lit.
 * @property {Int16Array} noteValues MIDI note per key.
 * @property {Uint8Array[]} history Earlier generations, oldest first.
 * @property {Uint8Array | null} heardCells The pattern that sounded most recently, while it is still on screen
 *   or in the history; every change of the keys brings a new array, so identity tells whether the keys on
 *   screen have sounded.
 * @property {number} generation
 * @property {boolean} autoplayActive
 * @property {number | null} hoveredCell
 * @property {PlayedChord | null} chord The chord played most recently.
 * @property {SoundSource} soundSource
 */

/**
 * @param {AppConfig} config
 * @returns {Settings} The settings the configuration file prescribes.
 */
export function createDefaultSettings(config) {
    return {
        rule: config.rule,
        intervals: [...config.intervals],
        coefficients: [...config.keyFields[config.activeKeyField].coefficients],
        randomDensity: config.randomDensity,
        tempo: config.tempo,
        arpeggio: config.arpeggio,
    };
}

/**
 * @param {AppConfig} config
 * @param {KeyField} keyField
 * @param {() => number} randomSource
 * @returns {AppState}
 */
export function createInitialState(config, keyField, randomSource) {
    const settings = createDefaultSettings(config);
    const cellCount = keyField.cells.length;
    return {
        settings,
        cells:
            config.startPattern === "random"
                ? createRandomCells(cellCount, settings.randomDensity, randomSource)
                : new Uint8Array(cellCount),
        noteValues: computeNoteValues(keyField.cells, settings.intervals, settings.coefficients, config.centerNote),
        history: [],
        heardCells: null,
        generation: 0,
        autoplayActive: false,
        hoveredCell: null,
        chord: null,
        soundSource: "synth",
    };
}
