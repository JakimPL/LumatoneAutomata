// @ts-check

import { sawtoothHarmonics, squareHarmonics } from "./patch.js";

/** @typedef {import("./patch.js").SynthPatch} SynthPatch */

const BRIGHT_HARMONIC_COUNT = 32;
const SOFT_HARMONIC_COUNT = 12;

/**
 * A struck-string tone: bright at the attack, mellowing as it decays, with low
 * notes ringing longer than high ones. It plays while recordings load and for
 * notes the recordings leave out.
 * @type {SynthPatch}
 */
export const STRUCK_STRING_PATCH = Object.freeze({
    harmonics: [0, 1, 0.52, 0.3, 0.17, 0.1, 0.06, 0.035, 0.02],
    unisonCents: [-4, 4],
    modulation: null,
    filter: { openRatio: 9, closedRatio: 2.4, fallSeconds: 0.35, resonance: 1 },
    amplitude: { attackSeconds: 0.004, longestDecaySeconds: 3.2, shortestDecaySeconds: 0.5, decayLossPerSemitone: 0.028 },
    gain: 1,
    space: 0,
});

/**
 * A bright synth pluck: detuned sawtooth waves through a filter that snaps shut.
 * @type {SynthPatch}
 */
export const PLUCK_PATCH = Object.freeze({
    harmonics: sawtoothHarmonics(BRIGHT_HARMONIC_COUNT),
    unisonCents: [-9, 0, 9],
    modulation: null,
    filter: { openRatio: 18, closedRatio: 1.6, fallSeconds: 0.09, resonance: 3 },
    amplitude: { attackSeconds: 0.002, longestDecaySeconds: 1.1, shortestDecaySeconds: 0.35, decayLossPerSemitone: 0.012 },
    gain: 0.9,
    space: 0.35,
});

/**
 * A round, hollow pluck: square waves under a gentle filter.
 * @type {SynthPatch}
 */
export const SOFT_PLUCK_PATCH = Object.freeze({
    harmonics: squareHarmonics(SOFT_HARMONIC_COUNT),
    unisonCents: [-5, 5],
    modulation: null,
    filter: { openRatio: 7, closedRatio: 1.2, fallSeconds: 0.18, resonance: 0.7 },
    amplitude: { attackSeconds: 0.006, longestDecaySeconds: 1.6, shortestDecaySeconds: 0.5, decayLossPerSemitone: 0.016 },
    gain: 0.8,
    space: 0.4,
});

/**
 * A glassy bell: a sine tone modulated at an inharmonic ratio, with shimmering
 * overtones that fade faster than the tone.
 * @type {SynthPatch}
 */
export const GLASS_PATCH = Object.freeze({
    harmonics: [0, 1],
    unisonCents: [-3, 3],
    modulation: { ratio: 3.5, index: 2.2, fallSeconds: 0.35 },
    filter: { openRatio: 24, closedRatio: 8, fallSeconds: 0.6, resonance: 0.7 },
    amplitude: { attackSeconds: 0.003, longestDecaySeconds: 2.8, shortestDecaySeconds: 0.9, decayLossPerSemitone: 0.022 },
    gain: 0.72,
    space: 0.45,
});
