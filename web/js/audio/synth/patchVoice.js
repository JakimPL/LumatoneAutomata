// @ts-check

import { createVoice } from "../voice.js";
import { HIGHEST_FILTER_FREQUENCY, noteFrequency, readDecaySeconds } from "./patch.js";

/** @typedef {import("../voice.js").Voice} Voice */
/** @typedef {import("./patch.js").SynthPatch} SynthPatch */
/** @typedef {import("./patch.js").FilterSweep} FilterSweep */
/** @typedef {import("./patch.js").FrequencyModulation} FrequencyModulation */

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
 * @param {BaseAudioContext} context
 * @param {FrequencyModulation} modulation
 * @param {number} frequency Frequency of the note.
 * @param {number} startTime
 * @returns {{ modulator: OscillatorNode, depth: GainNode }} A running modulator whose depth fades after the attack.
 */
function startModulator(context, modulation, frequency, startTime) {
    const modulator = context.createOscillator();
    modulator.frequency.value = frequency * modulation.ratio;
    const depth = context.createGain();
    depth.gain.setValueAtTime(modulation.index * frequency * modulation.ratio, startTime);
    depth.gain.setTargetAtTime(0, startTime, modulation.fallSeconds);
    modulator.connect(depth);
    modulator.start(startTime);
    return { modulator, depth };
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

    const modulation =
        patch.modulation === null ? null : startModulator(context, patch.modulation, frequency, startTime);
    const carriers = patch.unisonCents.map((detune) => {
        const carrier = context.createOscillator();
        carrier.setPeriodicWave(getWave(context, patch.harmonics));
        carrier.frequency.value = frequency;
        carrier.detune.value = detune;
        modulation?.depth.connect(carrier.frequency);
        carrier.connect(filter);
        carrier.start(startTime);
        return carrier;
    });

    const sources = modulation === null ? carriers : [...carriers, modulation.modulator];
    sources.forEach((source) => source.stop(endTime));
    return createVoice(envelope, sources, startTime);
}
