// @ts-check

/**
 * A note that is sounding or scheduled to sound.
 * @typedef {Object} Voice
 * @property {number} startTime Audio-clock time at which the note begins.
 * @property {(time: number) => void} release Fades the note out from the given time. A note released before it begins stays silent.
 */

/**
 * Where a voice sends its sound.
 * @typedef {Object} VoiceOutputs
 * @property {AudioNode} dry The direct sound.
 * @property {AudioNode} space The room reverb's input.
 */

const RELEASE_SECONDS = 0.5;
const RELEASE_TIME_CONSTANT = RELEASE_SECONDS / 4;

/**
 * Sends a voice's sound to the outputs: all of it directly, and a share of it into the room.
 * @param {BaseAudioContext} context
 * @param {GainNode} envelope Gain stage all of the voice's sources pass through.
 * @param {VoiceOutputs} outputs
 * @param {number} space Share of the sound sent to the room, from 0 to 1.
 * @returns {void}
 */
export function connectVoice(context, envelope, outputs, space) {
    envelope.connect(outputs.dry);
    if (space > 0) {
        const send = context.createGain();
        send.gain.value = space;
        envelope.connect(send).connect(outputs.space);
    }
}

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
