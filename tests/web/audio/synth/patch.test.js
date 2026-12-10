import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    LOWEST_DECAY_NOTE,
    noteFrequency,
    readDecaySeconds,
    sawtoothHarmonics,
    squareHarmonics,
} from "../../../../web/js/audio/synth/patch.js";

const AMPLITUDE = Object.freeze({
    attackSeconds: 0.01,
    longestDecaySeconds: 2,
    shortestDecaySeconds: 0.5,
    decayLossPerSemitone: 0.1,
});

describe("noteFrequency", () => {
    it("tunes A4 to 440 Hz and doubles per octave", () => {
        assert.equal(noteFrequency(69), 440);
        assert.equal(noteFrequency(81), 880);
    });
});

describe("readDecaySeconds", () => {
    it("rings longest at the lowest note", () => {
        assert.equal(readDecaySeconds(AMPLITUDE, LOWEST_DECAY_NOTE), 2);
    });

    it("shortens the decay with each semitone up", () => {
        assert.ok(Math.abs(readDecaySeconds(AMPLITUDE, LOWEST_DECAY_NOTE + 5) - 1.5) < 1e-9);
    });

    it("keeps the shortest decay for high notes and the longest for notes below the range", () => {
        assert.equal(readDecaySeconds(AMPLITUDE, 127), 0.5);
        assert.equal(readDecaySeconds(AMPLITUDE, 0), 2);
    });
});

describe("harmonic recipes", () => {
    it("builds a sawtooth from every harmonic", () => {
        assert.deepEqual(sawtoothHarmonics(3), [0, 1, 1 / 2, 1 / 3]);
    });

    it("builds a square wave from odd harmonics", () => {
        assert.deepEqual(squareHarmonics(4), [0, 1, 0, 1 / 3, 0]);
    });
});
