/** @typedef {import("../../../web/js/audio/engine.js").AudioEngine} AudioEngine */
/** @typedef {import("../../../web/js/audio/engine.js").Strike} Strike */
/** @typedef {import("../../../web/js/audio/soundLibrary.js").Sound} Sound */

export const FAKE_OUTPUT_LATENCY_SECONDS = 0.025;

/**
 * A sound output that records what it is asked to play. Its sound reaches the
 * listener a fixed output latency after the requested time, like a real one.
 * @typedef {Object} RecordingAudioEngine
 * @property {AudioEngine} engine
 * @property {Strike[][]} chords Every chord played, in order.
 * @property {number[]} notes Every single note played, in order.
 * @property {number[]} volumes Every volume set, in order.
 * @property {Sound[]} sounds Every sound switched to, in order.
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
    /** @type {Sound[]} */
    const sounds = [];
    return {
        chords,
        notes,
        volumes,
        sounds,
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
            useSound(sound) {
                sounds.push(sound);
            },
            setVolume(volume) {
                volumes.push(volume);
            },
        },
    };
}
