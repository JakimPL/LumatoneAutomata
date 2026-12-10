/** @typedef {import("../../../web/js/audio/engine.js").Strike} Strike */
/** @typedef {import("../../../web/js/audio/midiOutput.js").MidiOutput} MidiOutput */

/**
 * A MIDI output that records what it is asked to play.
 * @typedef {Object} RecordingMidiOutput
 * @property {MidiOutput} output
 * @property {Strike[][]} chords Every chord played, in order.
 * @property {number} releases How many times every held note was released.
 */

/**
 * @param {boolean} active Whether the output reports a selected, open port.
 * @returns {RecordingMidiOutput}
 */
export function createRecordingMidiOutput(active) {
    /** @type {RecordingMidiOutput} */
    const recording = {
        chords: [],
        releases: 0,
        output: {
            async connect() {},
            select() {},
            setChannel() {},
            setOneNoteAtATime() {},
            playChord(strikes) {
                recording.chords.push(strikes);
                return 0;
            },
            releaseAll() {
                recording.releases += 1;
            },
            isActive() {
                return active;
            },
        },
    };
    return recording;
}
