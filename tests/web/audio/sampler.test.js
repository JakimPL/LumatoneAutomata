import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { findNearestSample, parseSampleManifest } from "../../../web/js/audio/sampler.js";
import { DataFormatError } from "../../../web/js/validation/readers.js";

describe("parseSampleManifest", () => {
    it("reads the sample rate and the sampled notes", () => {
        const manifest = parseSampleManifest({ sampleRate: 44100, samples: [{ note: 60, file: "piano-060.mp3" }] });
        assert.deepEqual(manifest, { sampleRate: 44100, samples: [{ note: 60, file: "piano-060.mp3" }] });
    });

    it("rejects a sample without a file", () => {
        assert.throws(() => parseSampleManifest({ sampleRate: 44100, samples: [{ note: 60 }] }), DataFormatError);
    });
});

describe("findNearestSample", () => {
    const samples = { notes: [48, 51, 54], buffers: [], leadIns: [] };

    it("picks the recording closest in pitch", () => {
        assert.equal(findNearestSample(samples, 50), 1);
    });

    it("finds nothing far outside the sampled range", () => {
        assert.equal(findNearestSample(samples, 100), null);
    });
});
