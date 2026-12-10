// @ts-check

import { MIDI_CHANNEL_COUNT } from "../midi/schedule.js";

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
const STORAGE_FAILURES = new Set(["SecurityError", "QuotaExceededError", "InvalidAccessError"]);

/**
 * @param {unknown} error
 * @returns {error is DOMException} Whether the error tells that the browser refused to use its storage.
 */
function isStorageFailure(error) {
    return error instanceof DOMException && STORAGE_FAILURES.has(error.name);
}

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
 * @param {string} text
 * @returns {unknown} The parsed text, or null when it is not JSON.
 */
function parseStored(text) {
    try {
        return JSON.parse(text);
    } catch (error) {
        if (!(error instanceof SyntaxError)) {
            throw error;
        }
        return null;
    }
}

/**
 * Creates the store of MIDI choices on top of the browser's storage.
 * @param {() => Storage} openStorage Returns the storage; browsers that block storage throw a SecurityError here.
 * @returns {MidiPreferenceStore}
 */
export function createMidiPreferenceStore(openStorage) {
    return {
        load() {
            let text;
            try {
                text = openStorage().getItem(STORAGE_KEY);
            } catch (error) {
                if (!isStorageFailure(error)) {
                    throw error;
                }
                return null;
            }
            return text === null ? null : readPreferences(parseStored(text));
        },
        save(midi) {
            const text = JSON.stringify({
                portName: midi.output.portName,
                inputPortName: midi.input.portName,
                channel: midi.channel,
                builtInSound: midi.builtInSound,
                oneNoteAtATime: midi.oneNoteAtATime,
            });
            try {
                openStorage().setItem(STORAGE_KEY, text);
            } catch (error) {
                if (!isStorageFailure(error)) {
                    throw error;
                }
                console.warn(`MIDI choices were not saved: ${error.name}`);
            }
        },
    };
}
