import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { findNearestSample, parseSampleManifest } from "../../../web/js/audio/sampler.js";
import { DataFormatError } from "../../../web/js/validation/readers.js";

describe("parseSampleManifest", () => {
    it("reads the sample rate and the sampled notes", () => {
        const raw = { sampleRate: 44100, playbackGain: 1.5, samples: [{ note: 60, file: "060.mp3", cents: -12.5 }] };
        assert.deepEqual(parseSampleManifest(raw), raw);
    });

    it("rejects a sample without a file", () => {
        assert.throws(() => parseSampleManifest({ sampleRate: 44100, playbackGain: 1, samples: [{ note: 60 }] }), DataFormatError);
    });
});

describe("findNearestSample", () => {
    const samples = { notes: [48, 51, 54], cents: [0, 0, 0], buffers: [], leadIns: [], gain: 1 };

    it("picks the recording closest in pitch", () => {
        assert.equal(findNearestSample(samples, 50), 1);
    });

    it("reaches up to an octave beyond the outermost recordings", () => {
        assert.equal(findNearestSample(samples, 66), 2);
        assert.equal(findNearestSample(samples, 36), 0);
    });

    it("finds nothing further than an octave outside the sampled range", () => {
        assert.equal(findNearestSample(samples, 67), null);
        assert.equal(findNearestSample(samples, 35), null);
    });

    it("finds nothing inside a wide gap between recordings", () => {
        assert.equal(findNearestSample({ ...samples, notes: [48, 60], cents: [0, 0] }, 54), null);
    });
});
