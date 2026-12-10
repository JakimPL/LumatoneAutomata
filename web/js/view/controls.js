// @ts-check

import { staysDark } from "../automaton/grid.js";
import { parseRule } from "../automaton/rules.js";
import { formatMessage, getMessage } from "../messages.js";
import { formatLitKeys, formatSetup } from "../setup/serialization.js";
import { requireElement } from "./dom.js";

/** @typedef {import("../config/loader.js").KeyFieldDefinition} KeyFieldDefinition */
/** @typedef {import("../keyfield/keyfield.js").KeyField} KeyField */
/** @typedef {import("../state/actions.js").Actions} Actions */
/** @typedef {import("../state/appState.js").AppState} AppState */
/** @typedef {import("../state/store.js").Store<AppState>} AppStore */

const TEMPO_STEP = 5;

/** @type {Readonly<Record<string, string>>} */
const COMMAND_BY_KEY = {
    " ": "play",
    arrowright: "stepSilently",
    arrowleft: "stepBack",
    r: "randomize",
    backspace: "clear",
    enter: "copyKeys",
    c: "copySetup",
    p: "toggleAutoplay",
    "-": "slower",
    "+": "faster",
    "=": "faster",
    m: "openMidi",
    s: "openSettings",
    t: "focusTempo",
};

const REPEATABLE_COMMANDS = new Set(["slower", "faster"]);

/**
 * Connects the panel buttons and the keyboard shortcuts to the actions.
 * @param {Object} dependencies
 * @param {AppStore} dependencies.store
 * @param {Actions} dependencies.actions
 * @param {KeyField} dependencies.keyField
 * @param {KeyFieldDefinition} dependencies.keyFieldDefinition
 * @param {(text: string, confirmation: string) => Promise<void>} dependencies.copy
 * @param {(text: string) => void} dependencies.showToast
 * @param {() => void} dependencies.openMidi
 * @param {() => void} dependencies.openSettings
 * @param {() => void} dependencies.focusTempo
 * @returns {void}
 */
export function attachControls({
    store,
    actions,
    keyField,
    keyFieldDefinition,
    copy,
    showToast,
    openMidi,
    openSettings,
    focusTempo,
}) {
    const controls = requireElement("controls", HTMLElement);
    const backButton = requireElement("button-step-back", HTMLButtonElement);
    const autoplayButton = requireElement("button-toggle-autoplay", HTMLButtonElement);

    /** @type {Readonly<Record<string, () => void>>} */
    const commands = {
        play: () => actions.play(0),
        stepSilently: actions.stepSilently,
        stepBack: actions.stepBack,
        randomize: actions.randomize,
        clear: actions.clear,
        slower: () => actions.changeTempo(-TEMPO_STEP),
        faster: () => actions.changeTempo(TEMPO_STEP),
        openMidi,
        openSettings,
        focusTempo,
        toggleAutoplay() {
            const state = store.getState();
            if (!state.autoplayActive && staysDark(state.cells, parseRule(state.settings.rule))) {
                showToast(getMessage("toast.nothingLit"));
                return;
            }
            actions.toggleAutoplay();
        },
        copyKeys() {
            const { cells } = store.getState();
            const count = cells.reduce((total, value) => total + value, 0);
            void copy(formatLitKeys(keyField, cells), formatMessage("toast.keysCopied", { count }));
        },
        copySetup() {
            const state = store.getState();
            void copy(
                formatSetup(keyFieldDefinition, keyField, state.settings, state.cells),
                getMessage("toast.setupCopied"),
            );
        },
    };

    controls.addEventListener("click", (event) => {
        const button = event.target instanceof Element ? event.target.closest("button[data-command]") : null;
        if (!(button instanceof HTMLButtonElement)) {
            return;
        }
        commands[String(button.dataset.command)]();
        if (event.detail > 0) {
            button.blur();
        }
    });

    window.addEventListener("keydown", (event) => {
        const command = COMMAND_BY_KEY[event.key.toLowerCase()];
        const target = event.target;
        const typing =
            target instanceof HTMLInputElement ||
            target instanceof HTMLTextAreaElement ||
            target instanceof HTMLSelectElement;
        const pressingButton = target instanceof HTMLButtonElement && (event.key === " " || event.key === "Enter");
        if (
            command === undefined ||
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            typing ||
            pressingButton ||
            document.querySelector("dialog[open]") !== null ||
            (event.repeat && !REPEATABLE_COMMANDS.has(command))
        ) {
            return;
        }
        event.preventDefault();
        commands[command]();
    });

    /**
     * @param {AppState} state
     * @returns {void}
     */
    function show(state) {
        const atStart = state.history.length === 0;
        if (backButton.disabled !== atStart) {
            backButton.disabled = atStart;
        }
        const pressed = String(state.autoplayActive);
        if (autoplayButton.getAttribute("aria-pressed") !== pressed) {
            autoplayButton.setAttribute("aria-pressed", pressed);
        }
    }

    store.subscribe(show);
    show(store.getState());
}
