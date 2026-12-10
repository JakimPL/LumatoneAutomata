// @ts-check

/** @typedef {import("./instruments.js").Instrument} Instrument */
/** @typedef {import("./instruments.js").InstrumentId} InstrumentId */
/** @typedef {import("./sampler.js").SampleSet} SampleSet */
/** @typedef {import("./synth/patch.js").SynthPatch} SynthPatch */

/**
 * A sound ready to play: decoded recordings or a synthesizer patch.
 * @typedef {{ kind: "samples", samples: SampleSet, space: number } | { kind: "synth", patch: SynthPatch }} Sound
 */

/**
 * @typedef {Object} SoundLibrary
 * @property {(instrument: Instrument) => Promise<Sound>} load
 *   Returns the instrument's sound, downloading its recordings the first time it is asked for. A failed download
 *   is tried again on the next request.
 */

const MANIFEST_FILE_NAME = "manifest.json";

/**
 * Creates the store of sounds, which downloads each instrument's recordings
 * once and keeps them for the rest of the visit.
 * @param {Object} options
 * @param {URL} options.samplesDirectory Folder holding one folder of recordings per instrument; ends with a slash.
 * @param {(manifestUrl: URL, onProgress: (fraction: number) => void) => Promise<SampleSet>} options.loadSampleSet
 * @param {(id: InstrumentId, fraction: number) => void} options.onProgress
 *   Receives the share of an instrument's recordings decoded so far, from 0 to 1.
 * @returns {SoundLibrary}
 */
export function createSoundLibrary({ samplesDirectory, loadSampleSet, onProgress }) {
    /** @type {Map<InstrumentId, Promise<Sound>>} */
    const sounds = new Map();

    /**
     * @param {Instrument} instrument
     * @returns {Promise<Sound>}
     */
    async function fetchSound(instrument) {
        const { id, source } = instrument;
        if (source.kind === "synth") {
            return { kind: "synth", patch: source.patch };
        }
        const manifestUrl = new URL(`${source.folder}/${MANIFEST_FILE_NAME}`, samplesDirectory);
        const samples = await loadSampleSet(manifestUrl, (fraction) => onProgress(id, fraction));
        return { kind: "samples", samples, space: source.space };
    }

    return {
        load(instrument) {
            const known = sounds.get(instrument.id);
            if (known !== undefined) {
                return known;
            }
            const pending = fetchSound(instrument);
            sounds.set(instrument.id, pending);
            pending.catch(() => sounds.delete(instrument.id));
            return pending;
        },
    };
}
