// @ts-check

import { MIDI_CHANNEL_COUNT } from "../midi/schedule.js";
import { readStoredValue, writeStoredValue } from "./storage.js";

/** @typedef {import("./appState.js").MidiState} MidiState */

/**
 * The MIDI choices remembered between visits.
 * @typedef {Object} MidiPreferences
 * @property {string | null} outputPortName
 * @property {string | null} inputPortName
 * @property {number} channel
 * @property {boolean} builtInSound
 * @property {boolean} oneNoteAtATime
 */

/**
 * Keeps the MIDI choices between visits.
 * @typedef {Object} MidiPreferenceStore
 * @property {() => MidiPreferences | null} load
 *   Returns the choices of an earlier visit, or null when there are none or the browser keeps no storage.
 * @property {(midi: MidiState) => void} save Remembers the choices; they last for this visit only when storage is blocked.
 */

const STORAGE_KEY = "lumatone-automata.midi";
const SUBJECT = "MIDI choices";

/**
 * @param {unknown} stored
 * @returns {MidiPreferences} The valid choices of the stored value, with defaults for the rest.
 */
function readPreferences(stored) {
    const record = typeof stored === "object" && stored !== null ? /** @type {Record<string, unknown>} */ (stored) : {};
    const { portName, inputPortName, channel, builtInSound, oneNoteAtATime } = record;
    return {
        outputPortName: typeof portName === "string" ? portName : null,
        inputPortName: typeof inputPortName === "string" ? inputPortName : null,
        channel:
            typeof channel === "number" && Number.isInteger(channel) && channel >= 0 && channel < MIDI_CHANNEL_COUNT
                ? channel
                : 0,
        builtInSound: typeof builtInSound === "boolean" ? builtInSound : true,
        oneNoteAtATime: oneNoteAtATime === true,
    };
}

/**
 * Creates the store of MIDI choices on top of the browser's storage.
 * @param {() => Storage} openStorage Returns the storage; browsers that block storage throw a SecurityError here.
 * @returns {MidiPreferenceStore}
 */
export function createMidiPreferenceStore(openStorage) {
    return {
        load() {
            const stored = readStoredValue(openStorage, STORAGE_KEY);
            return stored.found ? readPreferences(stored.value) : null;
        },
        save(midi) {
            writeStoredValue(
                openStorage,
                STORAGE_KEY,
                {
                    portName: midi.output.portName,
                    inputPortName: midi.input.portName,
                    channel: midi.channel,
                    builtInSound: midi.builtInSound,
                    oneNoteAtATime: midi.oneNoteAtATime,
                },
                SUBJECT,
            );
        },
    };
}
