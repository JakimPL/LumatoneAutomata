// @ts-check

const ROOM_CHANNELS = 2;
const ROOM_SECONDS = 2.2;
const ROOM_PRE_DELAY_SECONDS = 0.012;
const ROOM_FADE_SECONDS = 0.42;
const ROOM_DARKENING = 0.55;

/**
 * Fills one channel of the room's echo: noise that fades away and grows
 * darker as it fades, the way a room soaks up high frequencies first.
 * @param {Float32Array} samples
 * @param {number} sampleRate
 * @param {() => number} randomSource Returns numbers from 0 up to 1.
 * @returns {void}
 */
function fillEcho(samples, sampleRate, randomSource) {
    const preDelay = Math.round(ROOM_PRE_DELAY_SECONDS * sampleRate);
    let smoothed = 0;
    for (let index = preDelay; index < samples.length; index += 1) {
        const position = (index - preDelay) / (samples.length - preDelay);
        const smoothing = ROOM_DARKENING * position;
        smoothed = smoothing * smoothed + (1 - smoothing) * (randomSource() * 2 - 1);
        samples[index] = smoothed * Math.exp(-(index - preDelay) / sampleRate / ROOM_FADE_SECONDS);
    }
}

/**
 * Creates a small room reverb that synthesized sounds send part of their
 * sound to, so they ring in a space the way the recordings do.
 * @param {BaseAudioContext} context
 * @param {() => number} randomSource Returns numbers from 0 up to 1.
 * @returns {ConvolverNode}
 */
export function createRoom(context, randomSource) {
    const echo = context.createBuffer(ROOM_CHANNELS, Math.round(ROOM_SECONDS * context.sampleRate), context.sampleRate);
    for (let channel = 0; channel < ROOM_CHANNELS; channel += 1) {
        fillEcho(echo.getChannelData(channel), context.sampleRate, randomSource);
    }
    const room = context.createConvolver();
    room.buffer = echo;
    return room;
}
