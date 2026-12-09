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
 * @property {(note: number) => number} playNote
 *   Sounds one note at once at a fixed loudness and lets it fade after a short hold, leaving the notes of chords
 *   untouched. Returns the seconds until the note reaches the listener.
 * @property {(samples: PianoSamples) => void} usePiano Plays piano recordings from now on.
 */

const MASTER_LEVEL = 0.55;
const VELOCITY_SCALE = 200;
const HIGHEST_CHORD_VELOCITY = 100;
const HIGHEST_MIDI_VELOCITY = 127;
const SCHEDULING_DELAY_SECONDS = 0.01;
const SINGLE_NOTE_VELOCITY = 70;
const SINGLE_NOTE_HOLD_SECONDS = 0.6;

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
 * @param {AudioContext} context
 * @returns {number} Seconds between the scheduled time of a sound and the moment it reaches the listener.
 */
function measureOutputDelay(context) {
    return SCHEDULING_DELAY_SECONDS + (context.outputLatency || context.baseLatency || 0);
}

/**
 * @param {number} velocity MIDI velocity.
 * @returns {number} Peak gain of a note struck with that velocity.
 */
function velocityToLevel(velocity) {
    return (velocity / HIGHEST_MIDI_VELOCITY) ** 2;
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
            const level = velocityToLevel(chordVelocity(strikes.length));
            ringing = strikes.map(({ note, delaySeconds }) => ({
                voice: startVoice(context, destination, note, level, chordTime + delaySeconds),
                delaySeconds,
            }));
            return leadSeconds + measureOutputDelay(context);
        },
        playNote(note) {
            const { context, destination, clock } = openOutput();
            const startTime = clock.toAudioTime(SCHEDULING_DELAY_SECONDS);
            const voice = startVoice(context, destination, note, velocityToLevel(SINGLE_NOTE_VELOCITY), startTime);
            voice.release(startTime + SINGLE_NOTE_HOLD_SECONDS);
            return measureOutputDelay(context);
        },
        usePiano(samples) {
            piano = samples;
        },
    };
}
