/** @typedef {import("../../../web/js/audio/engine.js").Strike} Strike */
/** @typedef {import("../../../web/js/audio/midiOutput.js").MidiOutput} MidiOutput */

/**
 * A MIDI output that records what it is asked to do.
 * @typedef {Object} RecordingMidiOutput
 * @property {MidiOutput} output
 * @property {{ strikes: Strike[], startsInSeconds: number, velocity: number }[]} chords Every chord played, in order.
 * @property {{ note: number, startsInSeconds: number, velocity: number }[]} notes Every single note played, in order.
 * @property {number[]} releaseDelays The delay of every release of the held notes, in order.
 * @property {(string | null)[]} selections Every port selected, in order.
 * @property {number[]} channels Every channel set, in order.
 * @property {boolean[]} oneNoteModes Every switch of one note at a time, in order.
 * @property {number} connections How many times access to MIDI devices was asked for.
 * @property {number} reconnections How many times the selected port was opened afresh.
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
        selections: [],
        channels: [],
        oneNoteModes: [],
        connections: 0,
        reconnections: 0,
        output: {
            async connect() {
                recording.connections += 1;
            },
            select(portId) {
                recording.selections.push(portId);
            },
            reconnect() {
                recording.reconnections += 1;
            },
            setChannel(channel) {
                recording.channels.push(channel);
            },
            setOneNoteAtATime(enabled) {
                recording.oneNoteModes.push(enabled);
            },
            playChord(strikes, startsInSeconds, velocity) {
                recording.chords.push({ strikes, startsInSeconds, velocity });
                return startsInSeconds;
            },
            playNote(note, startsInSeconds, velocity) {
                recording.notes.push({ note, startsInSeconds, velocity });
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
