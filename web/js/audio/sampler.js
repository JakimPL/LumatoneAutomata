// @ts-check

import { readInteger, readList, readNumber, readObject, readString } from "../validation/readers.js";
import { connectVoice, createVoice } from "./voice.js";

/** @typedef {import("./voice.js").Voice} Voice */
/** @typedef {import("./voice.js").VoiceOutputs} VoiceOutputs */

/**
 * Decoded recordings of an instrument, a few semitones apart.
 * @typedef {Object} SampleSet
 * @property {number[]} notes MIDI note of each recording.
 * @property {number[]} cents How far each recording lies from its note, in cents; positive when sharp.
 * @property {AudioBuffer[]} buffers
 * @property {number[]} leadIns Seconds of quiet before each recording's attack.
 * @property {number} gain Gain that brings the recordings to the loudness of the other instruments.
 */

/**
 * @typedef {Object} SampleManifest
 * @property {number} sampleRate
 * @property {number} playbackGain
 * @property {{ note: number, file: string, cents: number }[]} samples
 */

export class SampleLoadError extends Error {}

const LARGEST_SHIFT_SEMITONES = 2;
const LARGEST_EDGE_SHIFT_SEMITONES = 12;
const SEMITONES_PER_OCTAVE = 12;
const CENTS_PER_SEMITONE = 100;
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
                cents: readNumber(sample.cents, `samples[${index}].cents`, -100, 100),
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
        cents: manifest.samples.map((sample) => sample.cents),
        buffers,
        leadIns: buffers.map(measureLeadIn),
        gain: manifest.playbackGain,
    };
}

/**
 * Finds the recording that plays a note. Between the lowest and the highest
 * recording a note shifts the pitch of its neighbor by a few semitones;
 * beyond them the outermost recording reaches up to an octave further.
 * @param {SampleSet} samples
 * @param {number} note MIDI note.
 * @returns {number | null} Index of the recording closest in pitch, when one lies within reach.
 */
export function findNearestSample(samples, note) {
    let nearestIndex = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    samples.notes.forEach((sampledNote, index) => {
        const distance = Math.abs(sampledNote - note);
        if (distance <= nearestDistance) {
            nearestDistance = distance;
            nearestIndex = index;
        }
    });
    const outside = note < Math.min(...samples.notes) || note > Math.max(...samples.notes);
    return nearestDistance <= (outside ? LARGEST_EDGE_SHIFT_SEMITONES : LARGEST_SHIFT_SEMITONES) ? nearestIndex : null;
}

/**
 * Plays a recording, sped up or slowed down to reach the requested note in tune.
 * @param {BaseAudioContext} context
 * @param {VoiceOutputs} outputs
 * @param {SampleSet} samples
 * @param {number} sampleIndex
 * @param {number} note MIDI note.
 * @param {number} level Gain applied to the recording.
 * @param {number} space Share of the sound sent to the room reverb, from 0 to 1.
 * @param {number} startTime
 * @returns {Voice}
 */
export function startSampleVoice(context, outputs, samples, sampleIndex, note, level, space, startTime) {
    const source = context.createBufferSource();
    source.buffer = samples.buffers[sampleIndex];
    const shift = note - samples.notes[sampleIndex] - samples.cents[sampleIndex] / CENTS_PER_SEMITONE;
    source.playbackRate.value = 2 ** (shift / SEMITONES_PER_OCTAVE);
    const envelope = context.createGain();
    envelope.gain.value = level * RECORDING_GAIN * samples.gain;
    source.connect(envelope);
    connectVoice(context, envelope, outputs, space);
    source.start(startTime, samples.leadIns[sampleIndex]);
    return createVoice(envelope, [source], startTime);
}
