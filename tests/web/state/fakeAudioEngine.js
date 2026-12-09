/** @typedef {import("../../../web/js/audio/engine.js").AudioEngine} AudioEngine */
/** @typedef {import("../../../web/js/audio/engine.js").Strike} Strike */

/**
 * A sound output that records what it is asked to play.
 * @typedef {Object} RecordingAudioEngine
 * @property {AudioEngine} engine
 * @property {Strike[][]} chords Every chord played, in order.
 * @property {number[]} notes Every single note played, in order.
 */

/**
 * @returns {RecordingAudioEngine}
 */
export function createRecordingAudioEngine() {
    /** @type {Strike[][]} */
    const chords = [];
    /** @type {number[]} */
    const notes = [];
    return {
        chords,
        notes,
        engine: {
            unlock() {},
            playChord(strikes) {
                chords.push(strikes);
                return 0;
            },
            playNote(note) {
                notes.push(note);
                return 0;
            },
            usePiano() {},
        },
    };
}
