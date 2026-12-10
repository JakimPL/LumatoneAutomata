/** @typedef {import("../../../web/js/audio/engine.js").AudioEngine} AudioEngine */
/** @typedef {import("../../../web/js/audio/engine.js").Strike} Strike */

export const FAKE_OUTPUT_LATENCY_SECONDS = 0.025;

/**
 * A sound output that records what it is asked to play. Its sound reaches the
 * listener a fixed output latency after the requested time, like a real one.
 * @typedef {Object} RecordingAudioEngine
 * @property {AudioEngine} engine
 * @property {Strike[][]} chords Every chord played, in order.
 * @property {number[]} notes Every single note played, in order.
 * @property {number[]} volumes Every volume set, in order.
 */

/**
 * @returns {RecordingAudioEngine}
 */
export function createRecordingAudioEngine() {
    /** @type {Strike[][]} */
    const chords = [];
    /** @type {number[]} */
    const notes = [];
    /** @type {number[]} */
    const volumes = [];
    return {
        chords,
        notes,
        volumes,
        engine: {
            unlock() {},
            playChord(strikes, leadSeconds) {
                chords.push(strikes);
                return leadSeconds + FAKE_OUTPUT_LATENCY_SECONDS;
            },
            playNote(note) {
                notes.push(note);
                return FAKE_OUTPUT_LATENCY_SECONDS;
            },
            useSound() {},
            setVolume(volume) {
                volumes.push(volume);
            },
        },
    };
}
