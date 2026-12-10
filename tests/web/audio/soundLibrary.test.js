import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { SampleLoadError } from "../../../web/js/audio/sampler.js";
import { createSoundLibrary } from "../../../web/js/audio/soundLibrary.js";
import { STRUCK_STRING_PATCH } from "../../../web/js/audio/synth/patches.js";

/** @typedef {import("../../../web/js/audio/instruments.js").Instrument} Instrument */
/** @typedef {import("../../../web/js/audio/sampler.js").SampleSet} SampleSet */

const SAMPLES_DIRECTORY = new URL("https://example.test/samples/");

/** @type {Instrument} */
const SAMPLED = Object.freeze({
    id: "harp",
    name: "instrument.harp",
    family: "plucked",
    source: { kind: "samples", folder: "harp", space: 0.25 },
});

/** @type {Instrument} */
const SYNTHESIZED = Object.freeze({
    id: "pluck",
    name: "instrument.pluck",
    family: "synth",
    source: { kind: "synth", patch: STRUCK_STRING_PATCH },
});

/** @type {SampleSet} */
const SAMPLE_SET = Object.freeze({ notes: [60], cents: [0], buffers: [], leadIns: [0], gain: 1 });

/**
 * A recording loader whose downloads the test finishes or fails by hand.
 */
class ManualLoader {
    constructor() {
        /** @type {{ url: URL, onProgress: (fraction: number) => void, resolve: (set: SampleSet) => void, reject: (error: Error) => void }[]} */
        this.requests = [];
        /** @type {[string, number][]} */
        this.progress = [];
        this.load = /** @type {(url: URL, onProgress: (fraction: number) => void) => Promise<SampleSet>} */ (
            (url, onProgress) =>
                new Promise((resolve, reject) => this.requests.push({ url, onProgress, resolve, reject }))
        );
    }
}

describe("createSoundLibrary", () => {
    /** @type {ManualLoader} */
    let loader;
    /** @type {import("../../../web/js/audio/soundLibrary.js").SoundLibrary} */
    let library;

    beforeEach(() => {
        loader = new ManualLoader();
        library = createSoundLibrary({
            samplesDirectory: SAMPLES_DIRECTORY,
            loadSampleSet: loader.load,
            onProgress: (id, fraction) => loader.progress.push([id, fraction]),
        });
    });

    it("hands out a synthesized sound without downloading", async () => {
        const sound = await library.load(SYNTHESIZED);
        assert.deepEqual(sound, { kind: "synth", patch: STRUCK_STRING_PATCH });
        assert.equal(loader.requests.length, 0);
    });

    it("downloads the manifest from the instrument's folder and reports progress", async () => {
        const pending = library.load(SAMPLED);
        const [request] = loader.requests;
        assert.equal(request.url.href, "https://example.test/samples/harp/manifest.json");
        request.onProgress(0.5);
        request.resolve(SAMPLE_SET);
        assert.deepEqual(await pending, { kind: "samples", samples: SAMPLE_SET, space: 0.25 });
        assert.deepEqual(loader.progress, [["harp", 0.5]]);
    });

    it("downloads an instrument once, even when asked again while it loads", async () => {
        const first = library.load(SAMPLED);
        const second = library.load(SAMPLED);
        loader.requests[0].resolve(SAMPLE_SET);
        assert.equal(await first, await second);
        await library.load(SAMPLED);
        assert.equal(loader.requests.length, 1);
    });

    it("tries a failed download again on the next request", async () => {
        const failed = library.load(SAMPLED);
        loader.requests[0].reject(new SampleLoadError("Could not reach harp."));
        await assert.rejects(failed, SampleLoadError);
        const retried = library.load(SAMPLED);
        assert.equal(loader.requests.length, 2);
        loader.requests[1].resolve(SAMPLE_SET);
        assert.deepEqual(await retried, { kind: "samples", samples: SAMPLE_SET, space: 0.25 });
    });
});
