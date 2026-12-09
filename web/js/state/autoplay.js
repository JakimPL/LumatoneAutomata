// @ts-check

import { staysDark } from "../automaton/grid.js";
import { parseRule } from "../automaton/rules.js";

/** @typedef {import("./actions.js").Actions} Actions */
/** @typedef {import("./appState.js").AppState} AppState */
/** @typedef {import("./store.js").Store<AppState>} AppStore */

const MILLISECONDS_PER_MINUTE = 60000;
const MILLISECONDS_PER_SECOND = 1000;
const LOOKAHEAD_MILLISECONDS = 50;

/**
 * Plays one generation per beat while automatic playing is on, starting with
 * the keys on screen, and switches it off once every key is dark for good. A
 * rule that lights keys with no lit neighbors brings a dark board back to
 * life, so the playing goes on. Beats lie on an even time grid:
 * each one is prepared slightly ahead and handed to the sound output with the
 * exact time left until it is due, so a busy page leaves the rhythm steady.
 * @param {AppStore} store
 * @param {Actions} actions
 * @returns {void}
 */
export function startAutoplay(store, actions) {
    /** @type {number | null} */
    let timer = null;
    let nextBeatTime = 0;

    function playBeat() {
        const now = performance.now();
        nextBeatTime = Math.max(nextBeatTime, now);
        actions.play((nextBeatTime - now) / MILLISECONDS_PER_SECOND);
        const state = store.getState();
        if (staysDark(state.cells, parseRule(state.settings.rule))) {
            actions.stopAutoplay();
            return;
        }
        nextBeatTime += MILLISECONDS_PER_MINUTE / state.settings.tempo;
        timer = window.setTimeout(playBeat, Math.max(0, nextBeatTime - LOOKAHEAD_MILLISECONDS - performance.now()));
    }

    store.subscribe((state, previousState) => {
        if (state.autoplayActive === previousState.autoplayActive) {
            return;
        }
        if (timer !== null) {
            window.clearTimeout(timer);
            timer = null;
        }
        if (state.autoplayActive) {
            nextBeatTime = performance.now();
            playBeat();
        }
    });
}
