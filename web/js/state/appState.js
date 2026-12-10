// @ts-check

import { FULL_VOLUME } from "../audio/engine.js";
import { createRandomCells } from "../automaton/grid.js";
import { computeNoteValues } from "../music/layout.js";

/** @typedef {import("../config/loader.js").AppConfig} AppConfig */
/** @typedef {import("../keyfield/keyfield.js").KeyField} KeyField */

/** @typedef {import("../audio/instruments.js").InstrumentId} InstrumentId */
/** @typedef {import("../midi/connection.js").MidiPorts} MidiPorts */
/** @typedef {import("../midi/connection.js").MidiStatus} MidiStatus */

/**
 * The port a person chose for one direction of MIDI.
 * @typedef {Object} MidiPortChoice
 * @property {string | null} portId Port in use, or null for none.
 * @property {string | null} portName Name of the chosen port, used to find it again after a restart.
 * @property {string | null} unavailablePortId
 *   Port that failed to open or take notes, for example because another program holds it; it is chosen again only
 *   by the person.
 */

/**
 * Where the notes go besides the built-in sound, and where notes come from besides the pointer.
 * @typedef {Object} MidiState
 * @property {MidiStatus} status
 * @property {MidiPorts} ports Ports the browser offers.
 * @property {MidiPortChoice} output Port the notes are sent to.
 * @property {MidiPortChoice} input Port whose notes light keys.
 * @property {number} channel MIDI channel of the output from 0 to 15.
 * @property {boolean} builtInSound Whether the page plays the notes itself as well.
 * @property {boolean} oneNoteAtATime Whether each note ends as the next starts, for monophonic synthesizers.
 */

/**
 * The instrument of the built-in sound.
 * @typedef {Object} SoundState
 * @property {InstrumentId} chosen Instrument the person picked last.
 * @property {InstrumentId | null} heard Instrument that plays, or null while the built-in synthesizer stands in.
 * @property {InstrumentId | null} loading Instrument whose recordings are on their way.
 * @property {number} progress Share of the loading instrument's recordings decoded so far, from 0 to 1.
 */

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
 * @property {SoundState} sound
 * @property {number} volume Loudness of the built-in sound, from 0 for silence to 1 for full.
 * @property {MidiState} midi
 */

/** @type {MidiPortChoice} */
export const NO_PORT_CHOICE = Object.freeze({ portId: null, portName: null, unavailablePortId: null });

/**
 * @param {MidiState} midi
 * @returns {boolean} Whether a MIDI port takes the notes and the page leaves its own sound off.
 */
export function isMidiAlone(midi) {
    return midi.output.portId !== null && !midi.builtInSound;
}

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
        sound: { chosen: config.instrument, heard: null, loading: null, progress: 0 },
        volume: FULL_VOLUME,
        midi: {
            status: "idle",
            ports: { output: [], input: [] },
            output: NO_PORT_CHOICE,
            input: NO_PORT_CHOICE,
            channel: 0,
            builtInSound: true,
            oneNoteAtATime: false,
        },
    };
}
