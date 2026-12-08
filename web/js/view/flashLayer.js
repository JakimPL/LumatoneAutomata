// @ts-check

/** @typedef {import("./keybedScene.js").KeybedScene} KeybedScene */

/**
 * @typedef {Object} FlashLayer
 * @property {(scene: KeybedScene) => void} setScene Adopts a new key size and placement.
 * @property {(cells: number[], delaysSeconds: number[], startsInSeconds: number) => void} schedule
 *   Makes each listed key burst white once its delay has passed, counted from the start of the chord. Bursts of
 *   earlier chords that are due after that start are dropped.
 */

const FLASH_MILLISECONDS = 450;
const FLASH_STRENGTH = 0.8;
const FLASH_EASING = "cubic-bezier(0.5, 1, 0.89, 1)";
const MILLISECONDS_PER_SECOND = 1000;
const MARK_CLASS = "keybed__flash";

/**
 * Creates the layer that marks sounding keys with a short white burst. Every
 * key owns a small element, and the browser's compositor times and fades the
 * bursts, so they stay in step with the sound while the page is busy.
 * @param {HTMLElement} container Element that holds the burst of every key.
 * @param {number} cellCount
 * @returns {FlashLayer}
 */
export function createFlashLayer(container, cellCount) {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const marks = Array.from({ length: cellCount }, () => {
        const mark = document.createElement("i");
        mark.className = MARK_CLASS;
        container.append(mark);
        return mark;
    });
    /** @type {(Animation | null)[]} */
    const bursts = marks.map(() => null);
    const burstStarts = new Float64Array(cellCount);

    return {
        setScene(scene) {
            const { centersX, centersY } = scene.projection;
            const size = scene.sprites.capSize;
            container.style.setProperty("--flash-size", `${size}px`);
            container.style.setProperty("--flash-image", `url("${scene.sprites.flash.toDataURL()}")`);
            marks.forEach((mark, index) => {
                mark.style.transform = `translate(${centersX[index] - size / 2}px, ${centersY[index] - size / 2}px)`;
            });
        },
        schedule(cells, delaysSeconds, startsInSeconds) {
            if (reducedMotion.matches) {
                return;
            }
            const now = performance.now();
            const chordStart = now + startsInSeconds * MILLISECONDS_PER_SECOND;
            bursts.forEach((burst, index) => {
                if (burst !== null && burstStarts[index] >= chordStart) {
                    burst.cancel();
                    bursts[index] = null;
                }
            });
            cells.forEach((cell, place) => {
                const delay = (startsInSeconds + delaysSeconds[place]) * MILLISECONDS_PER_SECOND;
                bursts[cell] = marks[cell].animate(
                    { opacity: [FLASH_STRENGTH, 0] },
                    { duration: FLASH_MILLISECONDS, delay, easing: FLASH_EASING },
                );
                burstStarts[cell] = now + delay;
            });
        },
    };
}
