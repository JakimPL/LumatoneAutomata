// @ts-check

import { createClockLink } from "./clockLink.js";
import { chordNoteLevel, createPeakLimiter } from "./loudness.js";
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
 *   Sounds one note at once at the loudness of a single-note chord and lets it fade after a short hold, leaving
 *   the notes of chords untouched. Returns the seconds until the note reaches the listener.
 * @property {(samples: PianoSamples) => void} usePiano Plays piano recordings from now on.
 * @property {(volume: number) => void} setVolume
 *   Sets the loudness of everything the page plays, from 0 for silence to 1 for full; the change glides briefly
 *   so it makes no click.
 */

export const FULL_VOLUME = 1;
const MASTER_LEVEL = 0.5;
const VOLUME_GLIDE_SECONDS = 0.02;
const SCHEDULING_DELAY_SECONDS = 0.01;
const SINGLE_NOTE_HOLD_SECONDS = 0.6;

/**
 * @param {AudioContext} context
 * @returns {number} Seconds between the scheduled time of a sound and the moment it reaches the listener.
 */
function measureOutputDelay(context) {
    return SCHEDULING_DELAY_SECONDS + (context.outputLatency || context.baseLatency || 0);
}

/**
 * @param {number} volume From 0 to 1.
 * @returns {number} The gain of the master output; it grows with the square of the volume, the way loudness is heard.
 */
function readMasterLevel(volume) {
    return MASTER_LEVEL * volume * volume;
}

/**
 * Creates the sound output. It plays piano recordings once they are supplied
 * and a built-in synthesizer until then, and for notes the recordings leave out.
 * @returns {AudioEngine}
 */
export function createAudioEngine() {
    /** @type {{ context: AudioContext, destination: GainNode, clock: ClockLink } | null} */
    let output = null;
    let volume = FULL_VOLUME;
    /** @type {PianoSamples | null} */
    let piano = null;
    /** @type {{ voice: Voice, delaySeconds: number }[]} */
    let ringing = [];

    /**
     * @returns {{ context: AudioContext, destination: GainNode, clock: ClockLink }}
     */
    function openOutput() {
        if (output === null) {
            const context = new AudioContext();
            const master = context.createGain();
            master.gain.value = readMasterLevel(volume);
            master.connect(createPeakLimiter(context)).connect(context.destination);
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
            const level = chordNoteLevel(Math.max(1, strikes.length));
            ringing = strikes.map(({ note, delaySeconds }) => ({
                voice: startVoice(context, destination, note, level, chordTime + delaySeconds),
                delaySeconds,
            }));
            return leadSeconds + measureOutputDelay(context);
        },
        playNote(note) {
            const { context, destination, clock } = openOutput();
            const startTime = clock.toAudioTime(SCHEDULING_DELAY_SECONDS);
            const voice = startVoice(context, destination, note, chordNoteLevel(1), startTime);
            voice.release(startTime + SINGLE_NOTE_HOLD_SECONDS);
            return measureOutputDelay(context);
        },
        usePiano(samples) {
            piano = samples;
        },
        setVolume(nextVolume) {
            volume = nextVolume;
            if (output !== null) {
                const { context, destination } = output;
                destination.gain.setTargetAtTime(readMasterLevel(volume), context.currentTime, VOLUME_GLIDE_SECONDS);
            }
        },
    };
}
