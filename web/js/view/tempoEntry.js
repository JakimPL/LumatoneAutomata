// @ts-check

import { formatMessage } from "../messages.js";
import { requireElement, showText } from "./dom.js";
import { releaseFocusOutside } from "./focusOutside.js";

/** @typedef {import("../state/actions.js").Actions} Actions */
/** @typedef {import("../state/appState.js").AppState} AppState */
/** @typedef {import("../state/store.js").Store<AppState>} AppStore */

/**
 * @typedef {Object} TempoEntry
 * @property {() => void} focus Selects the tempo for typing.
 */

const SHORTEST_ENTRY_DIGITS = 2;
const LONGEST_ENTRY_DIGITS = 3;
const ARROW_STEP = 1;
const NON_DIGITS = /\D/g;

/**
 * Lets a person type the tempo into its legend under the slower and faster
 * buttons. Enter or a click elsewhere applies the typed value, Escape keeps
 * the current one, and the Up and Down arrows change it by one beat per minute.
 * @param {AppStore} store
 * @param {Actions} actions
 * @returns {TempoEntry}
 */
export function attachTempoEntry(store, actions) {
    const entry = requireElement("tempo-entry", HTMLInputElement);
    const announcement = requireElement("tempo-announcement", HTMLElement);
    let selectOnRelease = false;

    function fitWidth() {
        entry.style.setProperty("--digits", String(Math.max(SHORTEST_ENTRY_DIGITS, entry.value.length)));
    }

    /**
     * @param {number} tempo
     * @returns {void}
     */
    function showTempo(tempo) {
        entry.value = String(tempo);
        fitWidth();
    }

    /**
     * @returns {number}
     */
    function readTempo() {
        return store.getState().settings.tempo;
    }

    function apply() {
        if (entry.value !== "") {
            actions.setTempo(Number(entry.value));
        }
        showTempo(readTempo());
    }

    /**
     * @param {number} change
     * @returns {void}
     */
    function nudge(change) {
        const typed = entry.value === "" ? readTempo() : Number(entry.value);
        actions.setTempo(typed + change);
        showTempo(readTempo());
        entry.select();
    }

    entry.addEventListener("pointerdown", () => {
        selectOnRelease = document.activeElement !== entry;
    });
    entry.addEventListener("focus", () => entry.select());
    entry.addEventListener("mouseup", (event) => {
        // Releasing the button would otherwise replace the selection with a caret.
        if (selectOnRelease) {
            event.preventDefault();
        }
        selectOnRelease = false;
    });
    entry.addEventListener("input", () => {
        const digits = entry.value.replace(NON_DIGITS, "").slice(0, LONGEST_ENTRY_DIGITS);
        if (digits !== entry.value) {
            entry.value = digits;
        }
        fitWidth();
    });
    entry.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            entry.blur();
        } else if (event.key === "Escape") {
            event.preventDefault();
            showTempo(readTempo());
            entry.blur();
        } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            nudge(event.key === "ArrowUp" ? ARROW_STEP : -ARROW_STEP);
        }
    });
    entry.addEventListener("blur", apply);
    releaseFocusOutside(entry);

    /**
     * @param {AppState} state
     * @returns {void}
     */
    function show(state) {
        const { tempo } = state.settings;
        if (document.activeElement !== entry && entry.value !== String(tempo)) {
            showTempo(tempo);
        }
        showText(announcement, formatMessage("controls.tempo.announcement", { tempo }));
    }

    store.subscribe(show);
    show(store.getState());

    return {
        focus() {
            entry.focus();
            entry.select();
        },
    };
}
