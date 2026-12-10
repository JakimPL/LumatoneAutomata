// @ts-check

import { readInteger, readList, readNumber, readObject, readString } from "../validation/readers.js";
import { createVoice } from "./voice.js";

/** @typedef {import("./voice.js").Voice} Voice */

/**
 * Decoded recordings of an instrument, a few semitones apart.
 * @typedef {Object} SampleSet
 * @property {number[]} notes MIDI note of each recording.
 * @property {AudioBuffer[]} buffers
 * @property {number[]} leadIns Seconds of quiet before each recording's attack.
 * @property {number} gain Gain that brings the recordings to the loudness of the other instruments.
 */

/**
 * @typedef {Object} SampleManifest
 * @property {number} sampleRate
 * @property {number} playbackGain
 * @property {{ note: number, file: string }[]} samples
 */

export class SampleLoadError extends Error {}

const LARGEST_SHIFT_SEMITONES = 2;
const SEMITONES_PER_OCTAVE = 12;
const ATTACK_THRESHOLD = 0.004;
const ATTACK_MARGIN_SECONDS = 0.001;
const LONGEST_LEAD_IN_SECONDS = 0.1;
const DECODER_CHANNELS = 2;
const RECORDING_GAIN = 4;

/**
 * @param {unknown} raw
 * @returns {SampleManifest}
 * @throws {import("../validation/readers.js").DataFormatError} When a value is missing or has an unexpected type or range.
 */
export function parseSampleManifest(raw) {
    const source = readObject(raw, "manifest");
    return {
        sampleRate: readInteger(source.sampleRate, "sampleRate", 8000, 192000),
        playbackGain: readNumber(source.playbackGain, "playbackGain", 0.1, 10),
        samples: readList(source.samples, "samples").map((entry, index) => {
            const sample = readObject(entry, `samples[${index}]`);
            return {
                note: readInteger(sample.note, `samples[${index}].note`, 0, 127),
                file: readString(sample.file, `samples[${index}].file`),
            };
        }),
    };
}

/**
 * @param {URL} url
 * @returns {Promise<Response>}
 * @throws {SampleLoadError} When the file is unreachable.
 */
async function fetchFile(url) {
    let response;
    try {
        response = await fetch(url);
    } catch (error) {
        if (!(error instanceof TypeError)) {
            throw error;
        }
        throw new SampleLoadError(`Could not reach ${url.pathname}.`, { cause: error });
    }
    if (!response.ok) {
        throw new SampleLoadError(`Could not load ${url.pathname} (HTTP ${response.status}).`);
    }
    return response;
}

/**
 * @param {BaseAudioContext} decoder
 * @param {URL} url
 * @returns {Promise<AudioBuffer>}
 * @throws {SampleLoadError} When the file is unreachable or the browser cannot decode it.
 */
async function loadRecording(decoder, url) {
    const bytes = await (await fetchFile(url)).arrayBuffer();
    try {
        return await decoder.decodeAudioData(bytes);
    } catch (error) {
        if (!(error instanceof DOMException)) {
            throw error;
        }
        throw new SampleLoadError(`Could not decode ${url.pathname}.`, { cause: error });
    }
}

/**
 * Measures the quiet stretch an audio codec leaves before the first sound.
 * @param {AudioBuffer} buffer
 * @returns {number} Seconds to skip so playback begins at the attack.
 */
function measureLeadIn(buffer) {
    const samples = buffer.getChannelData(0);
    const limit = Math.min(samples.length, Math.round(LONGEST_LEAD_IN_SECONDS * buffer.sampleRate));
    for (let index = 0; index < limit; index += 1) {
        if (Math.abs(samples[index]) > ATTACK_THRESHOLD) {
            return Math.max(0, index / buffer.sampleRate - ATTACK_MARGIN_SECONDS);
        }
    }
    return 0;
}

/**
 * Downloads and decodes the recordings a manifest lists.
 * @param {URL} manifestUrl
 * @param {(fraction: number) => void} onProgress Receives the share of recordings decoded so far, from 0 to 1.
 * @returns {Promise<SampleSet>}
 * @throws {SampleLoadError} When the manifest or a recording is unreachable or undecodable.
 */
export async function loadSampleSet(manifestUrl, onProgress) {
    const manifest = parseSampleManifest(await (await fetchFile(manifestUrl)).json());
    const decoder = new OfflineAudioContext(DECODER_CHANNELS, 1, manifest.sampleRate);
    let decodedCount = 0;
    onProgress(0);
    const buffers = await Promise.all(
        manifest.samples.map(async (sample) => {
            const buffer = await loadRecording(decoder, new URL(sample.file, manifestUrl));
            decodedCount += 1;
            onProgress(decodedCount / manifest.samples.length);
            return buffer;
        }),
    );
    return {
        notes: manifest.samples.map((sample) => sample.note),
        buffers,
        leadIns: buffers.map(measureLeadIn),
        gain: manifest.playbackGain,
    };
}

/**
 * @param {SampleSet} samples
 * @param {number} note MIDI note.
 * @returns {number | null} Index of the recording closest in pitch, when one lies within reach.
 */
export function findNearestSample(samples, note) {
    let nearestIndex = null;
    let nearestDistance = LARGEST_SHIFT_SEMITONES;
    samples.notes.forEach((sampledNote, index) => {
        const distance = Math.abs(sampledNote - note);
        if (distance <= nearestDistance) {
            nearestDistance = distance;
            nearestIndex = index;
        }
    });
    return nearestIndex;
}

/**
 * Plays a recording, sped up or slowed down to reach the requested note.
 * @param {BaseAudioContext} context
 * @param {AudioNode} destination
 * @param {SampleSet} samples
 * @param {number} sampleIndex
 * @param {number} note MIDI note.
 * @param {number} level Gain applied to the recording.
 * @param {number} startTime
 * @returns {Voice}
 */
export function startSampleVoice(context, destination, samples, sampleIndex, note, level, startTime) {
    const source = context.createBufferSource();
    source.buffer = samples.buffers[sampleIndex];
    source.playbackRate.value = 2 ** ((note - samples.notes[sampleIndex]) / SEMITONES_PER_OCTAVE);
    const envelope = context.createGain();
    envelope.gain.value = level * RECORDING_GAIN * samples.gain;
    source.connect(envelope).connect(destination);
    source.start(startTime, samples.leadIns[sampleIndex]);
    return createVoice(envelope, [source], startTime);
}
