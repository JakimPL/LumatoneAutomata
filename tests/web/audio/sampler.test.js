import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { findNearestSample, parseSampleManifest } from "../../../web/js/audio/sampler.js";
import { DataFormatError } from "../../../web/js/validation/readers.js";

describe("parseSampleManifest", () => {
    it("reads the sample rate and the sampled notes", () => {
        const raw = { sampleRate: 44100, playbackGain: 1.5, samples: [{ note: 60, file: "060.mp3" }] };
        assert.deepEqual(parseSampleManifest(raw), raw);
    });

    it("rejects a sample without a file", () => {
        assert.throws(() => parseSampleManifest({ sampleRate: 44100, playbackGain: 1, samples: [{ note: 60 }] }), DataFormatError);
    });
});

describe("findNearestSample", () => {
    const samples = { notes: [48, 51, 54], buffers: [], leadIns: [], gain: 1 };

    it("picks the recording closest in pitch", () => {
        assert.equal(findNearestSample(samples, 50), 1);
    });

    it("finds nothing far outside the sampled range", () => {
        assert.equal(findNearestSample(samples, 100), null);
    });
});
