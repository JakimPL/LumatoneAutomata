// @ts-check

import { createVoice } from "../voice.js";
import { HIGHEST_FILTER_FREQUENCY, noteFrequency, readDecaySeconds } from "./patch.js";

/** @typedef {import("../voice.js").Voice} Voice */
/** @typedef {import("./patch.js").SynthPatch} SynthPatch */
/** @typedef {import("./patch.js").FilterSweep} FilterSweep */

/**
 * Where a voice sends its sound.
 * @typedef {Object} VoiceOutputs
 * @property {AudioNode} dry The direct sound.
 * @property {AudioNode} space The room reverb's input.
 */

const RING_OUT_DECAYS = 2.5;
const DECAY_TIME_CONSTANTS = 3;

/** @type {WeakMap<BaseAudioContext, Map<readonly number[], PeriodicWave>>} */
const wavesByContext = new WeakMap();

/**
 * @param {BaseAudioContext} context
 * @param {readonly number[]} harmonics
 * @returns {PeriodicWave} The wave of the harmonics, built once per context.
 */
function getWave(context, harmonics) {
    let waves = wavesByContext.get(context);
    if (waves === undefined) {
        waves = new Map();
        wavesByContext.set(context, waves);
    }
    let wave = waves.get(harmonics);
    if (wave === undefined) {
        wave = context.createPeriodicWave(new Float32Array(harmonics.length), new Float32Array(harmonics));
        waves.set(harmonics, wave);
    }
    return wave;
}

/**
 * @param {BaseAudioContext} context
 * @param {FilterSweep} sweep
 * @param {number} frequency Frequency of the note.
 * @param {number} startTime
 * @returns {BiquadFilterNode}
 */
function createSweepingFilter(context, sweep, frequency, startTime) {
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = sweep.resonance;
    filter.frequency.setValueAtTime(Math.min(HIGHEST_FILTER_FREQUENCY, frequency * sweep.openRatio), startTime);
    filter.frequency.setTargetAtTime(
        Math.min(HIGHEST_FILTER_FREQUENCY, frequency * sweep.closedRatio),
        startTime,
        sweep.fallSeconds,
    );
    return filter;
}

/**
 * Starts one note of a synthesized sound.
 * @param {BaseAudioContext} context
 * @param {VoiceOutputs} outputs
 * @param {SynthPatch} patch
 * @param {number} note MIDI note.
 * @param {number} level Peak gain before the patch's own gain.
 * @param {number} startTime
 * @returns {Voice}
 */
export function startPatchVoice(context, outputs, patch, note, level, startTime) {
    const frequency = noteFrequency(note);
    const decaySeconds = readDecaySeconds(patch.amplitude, note);
    const attackEnd = startTime + patch.amplitude.attackSeconds;
    const endTime = startTime + decaySeconds * RING_OUT_DECAYS;

    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, startTime);
    envelope.gain.linearRampToValueAtTime(level * patch.gain, attackEnd);
    envelope.gain.setTargetAtTime(0, attackEnd, decaySeconds / DECAY_TIME_CONSTANTS);
    envelope.connect(outputs.dry);
    if (patch.space > 0) {
        const send = context.createGain();
        send.gain.value = patch.space;
        envelope.connect(send).connect(outputs.space);
    }

    const filter = createSweepingFilter(context, patch.filter, frequency, startTime);
    filter.connect(envelope);

    const oscillators = patch.unisonCents.map((detune) => {
        const oscillator = context.createOscillator();
        oscillator.setPeriodicWave(getWave(context, patch.harmonics));
        oscillator.frequency.value = frequency;
        oscillator.detune.value = detune;
        oscillator.connect(filter);
        oscillator.start(startTime);
        oscillator.stop(endTime);
        return oscillator;
    });

    return createVoice(envelope, oscillators, startTime);
}
