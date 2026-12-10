// @ts-check

const SINGLE_NOTE_LEVEL = 0.3;
const CHORD_POWER_GROWTH = 0.25;
const LIMITER_THRESHOLD_DECIBELS = -6;
const LIMITER_KNEE_DECIBELS = 6;
const LIMITER_RATIO = 12;
const LIMITER_ATTACK_SECONDS = 0.002;
const LIMITER_RELEASE_SECONDS = 0.25;
const SINGLE_NOTE_VELOCITY = 100;

/**
 * Gives the peak gain of each note of a chord. Notes of a chord add up in
 * power, so the combined power of a chord grows with the note count raised to
 * a small exponent: a full chord sounds moderately louder than a single note,
 * and each of its notes is softer.
 * @param {number} noteCount Must be at least 1.
 * @returns {number}
 */
export function chordNoteLevel(noteCount) {
    return SINGLE_NOTE_LEVEL * noteCount ** ((CHORD_POWER_GROWTH - 1) / 2);
}

/**
 * Gives the MIDI velocity of each note of a chord. It follows the same curve
 * as the built-in sound: a synthesizer turns velocity into a gain close to
 * its square, so the velocity falls with the square root of the note level.
 * @param {number} noteCount Must be at least 1.
 * @returns {number} MIDI velocity from 1 to 100.
 */
export function chordNoteVelocity(noteCount) {
    return Math.max(1, Math.round(SINGLE_NOTE_VELOCITY * Math.sqrt(chordNoteLevel(noteCount) / chordNoteLevel(1))));
}

/**
 * Creates the last stage of the sound output, which tames the loudest peaks
 * of large chords and leaves quieter passages untouched.
 * @param {BaseAudioContext} context
 * @returns {DynamicsCompressorNode}
 */
export function createPeakLimiter(context) {
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = LIMITER_THRESHOLD_DECIBELS;
    limiter.knee.value = LIMITER_KNEE_DECIBELS;
    limiter.ratio.value = LIMITER_RATIO;
    limiter.attack.value = LIMITER_ATTACK_SECONDS;
    limiter.release.value = LIMITER_RELEASE_SECONDS;
    return limiter;
}
