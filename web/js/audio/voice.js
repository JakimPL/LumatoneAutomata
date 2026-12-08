// @ts-check

/**
 * A note that is sounding or scheduled to sound.
 * @typedef {Object} Voice
 * @property {number} startTime Audio-clock time at which the note begins.
 * @property {(time: number) => void} release Fades the note out from the given time. A note released before it begins stays silent.
 */

const RELEASE_SECONDS = 0.5;
const RELEASE_TIME_CONSTANT = RELEASE_SECONDS / 4;

/**
 * Wraps the audio nodes of one note into a voice.
 * @param {GainNode} envelope Gain stage all of the note's sources pass through.
 * @param {AudioScheduledSourceNode[]} sources
 * @param {number} startTime
 * @returns {Voice}
 */
export function createVoice(envelope, sources, startTime) {
    return {
        startTime,
        release(time) {
            if (time <= startTime) {
                envelope.disconnect();
                sources.forEach((source) => source.stop());
                return;
            }
            envelope.gain.cancelScheduledValues(time);
            envelope.gain.setTargetAtTime(0, time, RELEASE_TIME_CONSTANT);
            sources.forEach((source) => source.stop(time + RELEASE_SECONDS));
        },
    };
}
