/** @typedef {import("../../../web/js/audio/engine.js").Strike} Strike */
/** @typedef {import("../../../web/js/audio/midiOutput.js").MidiOutput} MidiOutput */

/**
 * A MIDI output that records what it is asked to play.
 * @typedef {Object} RecordingMidiOutput
 * @property {MidiOutput} output
 * @property {{ strikes: Strike[], startsInSeconds: number, velocity: number }[]} chords Every chord played, in order.
 * @property {number[]} notes Every single note played, in order.
 * @property {number[]} releaseDelays The delay of every release of the held notes, in order.
 */

/**
 * @param {boolean} active Whether the output reports a selected, connected port.
 * @returns {RecordingMidiOutput}
 */
export function createRecordingMidiOutput(active) {
    /** @type {RecordingMidiOutput} */
    const recording = {
        chords: [],
        notes: [],
        releaseDelays: [],
        output: {
            async connect() {},
            select() {},
            reconnect() {},
            setChannel() {},
            setOneNoteAtATime() {},
            playChord(strikes, startsInSeconds, velocity) {
                recording.chords.push({ strikes, startsInSeconds, velocity });
                return startsInSeconds;
            },
            playNote(note) {
                recording.notes.push(note);
            },
            releaseAll(delaySeconds) {
                recording.releaseDelays.push(delaySeconds);
            },
            isActive() {
                return active;
            },
        },
    };
    return recording;
}
