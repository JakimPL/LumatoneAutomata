// @ts-check

/**
 * @typedef {Object} ClockLink
 * @property {(delaySeconds: number) => number} toAudioTime
 *   Returns the audio-clock time that lies the given delay after the present moment.
 */

const DRIFT_SECONDS_PER_SECOND = 0.0005;
const LARGEST_CLOCK_STEP_SECONDS = 0.15;
const MILLISECONDS_PER_SECOND = 1000;

/**
 * Links the page's clock to the audio clock so that moments spaced evenly on
 * the page are spaced evenly in the sound. The audio clock advances in steps,
 * which makes a single reading lag by up to one step; the link follows the
 * most advanced recent reading and so stays steady from beat to beat.
 * @param {BaseAudioContext} context
 * @returns {ClockLink}
 */
export function createClockLink(context) {
    let lead = Number.NEGATIVE_INFINITY;
    let measuredAt = 0;

    return {
        toAudioTime(delaySeconds) {
            const pageTime = performance.now() / MILLISECONDS_PER_SECOND;
            const reading = context.currentTime - pageTime;
            const expected = lead - (pageTime - measuredAt) * DRIFT_SECONDS_PER_SECOND;
            lead = expected - reading > LARGEST_CLOCK_STEP_SECONDS ? reading : Math.max(reading, expected);
            measuredAt = pageTime;
            return pageTime + lead + delaySeconds;
        },
    };
}
