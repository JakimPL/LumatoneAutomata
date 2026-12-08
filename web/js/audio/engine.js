// @ts-check

import { createClockLink } from "./clockLink.js";
import { findNearestSample, startSampleVoice } from "./sampler.js";
import { startSynthVoice } from "./synth.js";

/** @typedef {import("./clockLink.js").ClockLink} ClockLink */
/** @typedef {import("./sampler.js").PianoSamples} PianoSamples */
/** @typedef {import("./voice.js").Voice} Voice */

/**
 * One note of a chord.
 * @typedef {Object} Strike
 * @property {number} note MIDI note.
 * @property {number} delaySeconds Time from the start of the chord to this note.
 */

/**
 * @typedef {Object} AudioEngine
 * @property {() => void} unlock Starts audio output; call from a click, touch or key press.
 * @property {(strikes: Strike[], leadSeconds: number) => number} playChord
 *   Schedules a chord to start the given time from now and returns the seconds until its start reaches the
 *   listener. Notes of the previous chord fade out in the order they were struck as the new chord unfolds, and
 *   those still waiting to sound are dropped.
 * @property {(samples: PianoSamples) => void} usePiano Plays piano recordings from now on.
 */

const MASTER_LEVEL = 0.55;
const VELOCITY_SCALE = 200;
const HIGHEST_CHORD_VELOCITY = 100;
const HIGHEST_MIDI_VELOCITY = 127;
const SCHEDULING_DELAY_SECONDS = 0.01;

/**
 * Softens every note as chords grow, so loudness stays even.
 * @param {number} noteCount
 * @returns {number} MIDI velocity from 0 to 100.
 */
export function chordVelocity(noteCount) {
    if (noteCount === 0) {
        return 0;
    }
    return Math.max(1, Math.min(HIGHEST_CHORD_VELOCITY, Math.round(VELOCITY_SCALE / Math.sqrt(noteCount))));
}

/**
 * Creates the sound output. It plays piano recordings once they are supplied
 * and a built-in synthesizer until then, and for notes the recordings leave out.
 * @returns {AudioEngine}
 */
export function createAudioEngine() {
    /** @type {{ context: AudioContext, destination: AudioNode, clock: ClockLink } | null} */
    let output = null;
    /** @type {PianoSamples | null} */
    let piano = null;
    /** @type {{ voice: Voice, delaySeconds: number }[]} */
    let ringing = [];

    /**
     * @returns {{ context: AudioContext, destination: AudioNode, clock: ClockLink }}
     */
    function openOutput() {
        if (output === null) {
            const context = new AudioContext();
            const master = context.createGain();
            master.gain.value = MASTER_LEVEL;
            master.connect(context.createDynamicsCompressor()).connect(context.destination);
            output = { context, destination: master, clock: createClockLink(context) };
        }
        return output;
    }

    /**
     * @param {BaseAudioContext} context
     * @param {AudioNode} destination
     * @param {number} note
     * @param {number} level
     * @param {number} startTime
     * @returns {Voice}
     */
    function startVoice(context, destination, note, level, startTime) {
        const sampleIndex = piano === null ? null : findNearestSample(piano, note);
        return piano === null || sampleIndex === null
            ? startSynthVoice(context, destination, note, level, startTime)
            : startSampleVoice(context, destination, piano, sampleIndex, note, level, startTime);
    }

    return {
        unlock() {
            const { context } = openOutput();
            if (context.state === "suspended") {
                void context.resume();
            }
        },
        playChord(strikes, leadSeconds) {
            const { context, destination, clock } = openOutput();
            const chordTime = clock.toAudioTime(SCHEDULING_DELAY_SECONDS + leadSeconds);
            ringing.forEach(({ voice, delaySeconds }) => {
                voice.release(voice.startTime >= chordTime ? chordTime : chordTime + delaySeconds);
            });
            const level = (chordVelocity(strikes.length) / HIGHEST_MIDI_VELOCITY) ** 2;
            ringing = strikes.map(({ note, delaySeconds }) => ({
                voice: startVoice(context, destination, note, level, chordTime + delaySeconds),
                delaySeconds,
            }));
            const outputLatency = context.outputLatency || context.baseLatency || 0;
            return leadSeconds + SCHEDULING_DELAY_SECONDS + outputLatency;
        },
        usePiano(samples) {
            piano = samples;
        },
    };
}
