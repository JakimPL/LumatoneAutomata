// @ts-check

/**
 * @typedef {Object} Fader
 * @property {() => boolean} isFading True while a blend is running.
 * @property {(milliseconds: number) => void} fade
 *   Blends from the origin picture to the target picture over the given time; zero shows the target at once.
 */

/**
 * Blends between two stacked pictures of the same scene. The browser's
 * compositor performs the blend, so the page does no drawing while it runs.
 * @param {HTMLCanvasElement} originCanvas Picture of the state being left.
 * @param {HTMLCanvasElement} targetCanvas Picture of the state being entered.
 * @returns {Fader}
 */
export function createFader(originCanvas, targetCanvas) {
    const additive = CSS.supports("mix-blend-mode", "plus-lighter");
    /** @type {Animation[]} */
    let animations = [];
    let fadeEnd = 0;

    return {
        isFading: () => performance.now() < fadeEnd,
        fade(milliseconds) {
            animations.forEach((animation) => animation.cancel());
            originCanvas.style.opacity = "0";
            targetCanvas.style.opacity = "1";
            fadeEnd = performance.now() + milliseconds;
            animations =
                milliseconds > 0
                    ? [
                          targetCanvas.animate({ opacity: [0, 1] }, milliseconds),
                          originCanvas.animate({ opacity: additive ? [1, 0] : [1, 1] }, milliseconds),
                      ]
                    : [];
        },
    };
}
