// @ts-check

/** @typedef {import("./appState.js").MidiState} MidiState */

/**
 * The MIDI choices remembered between visits.
 * @typedef {Pick<MidiState, "portName" | "channel" | "builtInSound" | "oneNoteAtATime">} MidiPreferences
 */

const STORAGE_KEY = "lumatone-automata.midi";

/**
 * Reads the MIDI choices made on an earlier visit.
 * @returns {MidiPreferences | null} Null when there are none or the browser keeps no storage.
 */
export function loadMidiPreferences() {
    try {
        const text = window.localStorage.getItem(STORAGE_KEY);
        if (text === null) {
            return null;
        }
        const stored = JSON.parse(text);
        return {
            portName: typeof stored.portName === "string" ? stored.portName : null,
            channel: Number.isInteger(stored.channel) && stored.channel >= 0 && stored.channel < 16 ? stored.channel : 0,
            builtInSound: typeof stored.builtInSound === "boolean" ? stored.builtInSound : true,
            oneNoteAtATime: stored.oneNoteAtATime === true,
        };
    } catch {
        return null;
    }
}

/**
 * Remembers the MIDI choices for the next visit.
 * @param {MidiState} midi
 * @returns {void}
 */
export function saveMidiPreferences(midi) {
    try {
        window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({
                portName: midi.portName,
                channel: midi.channel,
                builtInSound: midi.builtInSound,
                oneNoteAtATime: midi.oneNoteAtATime,
            }),
        );
    } catch {
        // Storage can be blocked; the choices then last for this visit only.
    }
}
