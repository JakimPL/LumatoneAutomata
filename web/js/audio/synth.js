// @ts-check

import { createVoice } from "./voice.js";

/** @typedef {import("./voice.js").Voice} Voice */

const HARMONIC_LEVELS = [0, 1, 0.52, 0.3, 0.17, 0.1, 0.06, 0.035, 0.02];
const DETUNE_CENTS = 4;
const ATTACK_SECONDS = 0.004;
const LONGEST_DECAY_SECONDS = 3.2;
const SHORTEST_DECAY_SECONDS = 0.5;
const DECAY_LOSS_PER_SEMITONE = 0.028;
const LOWEST_PIANO_NOTE = 21;
const BRIGHTNESS_OPEN = 9;
const BRIGHTNESS_CLOSED = 2.4;
const BRIGHTNESS_FALL_SECONDS = 0.35;
const HIGHEST_FILTER_FREQUENCY = 14000;
const CONCERT_PITCH = 440;
const CONCERT_PITCH_NOTE = 69;

/** @type {WeakMap<BaseAudioContext, PeriodicWave>} */
const waveByContext = new WeakMap();

/**
 * @param {BaseAudioContext} context
 * @returns {PeriodicWave}
 */
function getPianoWave(context) {
    let wave = waveByContext.get(context);
    if (wave === undefined) {
        wave = context.createPeriodicWave(new Float32Array(HARMONIC_LEVELS.length), new Float32Array(HARMONIC_LEVELS));
        waveByContext.set(context, wave);
    }
    return wave;
}

/**
 * Starts a struck-string tone: bright at the attack, mellowing as it decays,
 * with low notes ringing longer than high ones.
 * @param {BaseAudioContext} context
 * @param {AudioNode} destination
 * @param {number} note MIDI note.
 * @param {number} level Peak gain.
 * @param {number} startTime
 * @returns {Voice}
 */
export function startSynthVoice(context, destination, note, level, startTime) {
    const frequency = CONCERT_PITCH * 2 ** ((note - CONCERT_PITCH_NOTE) / 12);
    const decaySeconds = Math.max(
        SHORTEST_DECAY_SECONDS,
        Math.min(LONGEST_DECAY_SECONDS, LONGEST_DECAY_SECONDS - (note - LOWEST_PIANO_NOTE) * DECAY_LOSS_PER_SEMITONE),
    );
    const endTime = startTime + decaySeconds * 2.5;

    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, startTime);
    envelope.gain.linearRampToValueAtTime(level, startTime + ATTACK_SECONDS);
    envelope.gain.setTargetAtTime(0, startTime + ATTACK_SECONDS, decaySeconds / 3);

    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.min(HIGHEST_FILTER_FREQUENCY, frequency * BRIGHTNESS_OPEN), startTime);
    filter.frequency.setTargetAtTime(
        Math.min(HIGHEST_FILTER_FREQUENCY, frequency * BRIGHTNESS_CLOSED),
        startTime,
        BRIGHTNESS_FALL_SECONDS,
    );
    filter.connect(envelope).connect(destination);

    const oscillators = [-DETUNE_CENTS, DETUNE_CENTS].map((detune) => {
        const oscillator = context.createOscillator();
        oscillator.setPeriodicWave(getPianoWave(context));
        oscillator.frequency.value = frequency;
        oscillator.detune.value = detune;
        oscillator.connect(filter);
        oscillator.start(startTime);
        oscillator.stop(endTime);
        return oscillator;
    });

    return createVoice(envelope, oscillators, startTime);
}
