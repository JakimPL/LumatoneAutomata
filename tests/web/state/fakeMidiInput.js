/** @typedef {import("../../../web/js/midi/input.js").MidiInput} MidiInput */

/**
 * A MIDI input that records what it is asked to do.
 * @typedef {Object} RecordingMidiInput
 * @property {MidiInput} input
 * @property {(string | null)[]} selections Every port selected, in order.
 * @property {number} reconnections How many times the selected port was opened afresh.
 */

/**
 * @returns {RecordingMidiInput}
 */
export function createRecordingMidiInput() {
    /** @type {RecordingMidiInput} */
    const recording = {
        selections: [],
        reconnections: 0,
        input: {
            select(portId) {
                recording.selections.push(portId);
            },
            reconnect() {
                recording.reconnections += 1;
            },
        },
    };
    return recording;
}
