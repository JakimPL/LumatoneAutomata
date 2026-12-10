// @ts-check

import { requireElement, showText } from "../dom.js";
import { createChannelPads } from "./channelPads.js";
import { placeDropDown } from "../dropDownPlacement.js";
import { describeMidiNotice, listPortRows, readMidiLamp, readPortLamp } from "./midiWording.js";
import { createPortList } from "./portList.js";

/** @typedef {import("../../midi/connection.js").MidiDirection} MidiDirection */
/** @typedef {import("../../state/appState.js").AppState} AppState */
/** @typedef {import("../../state/appState.js").MidiState} MidiState */
/** @typedef {import("../../state/midiActions.js").MidiActions} MidiActions */
/** @typedef {import("../../state/store.js").Store<AppState>} AppStore */
/** @typedef {import("./portList.js").PortList} PortList */

/**
 * @typedef {Object} MidiPanel
 * @property {() => void} open Opens the MIDI panel next to its button.
 */

/**
 * The parts of the panel that belong to one direction.
 * @typedef {Object} DirectionParts
 * @property {HTMLButtonElement} tab
 * @property {HTMLElement} ports
 * @property {PortList} portList
 */

/** @type {readonly MidiDirection[]} */
const DIRECTIONS = Object.freeze(["output", "input"]);

/**
 * Connects the MIDI panel on the instrument: the lamp button on the panel and
 * the drop-down it opens. The drop-down has an Output and an Input tab that
 * share one port display, the search for devices and the output channel. It
 * keeps one size in every state.
 * @param {Object} dependencies
 * @param {AppStore} dependencies.store
 * @param {MidiActions} dependencies.midiActions
 * @returns {MidiPanel}
 */
export function attachMidiPanel({ store, midiActions }) {
    const dialog = requireElement("midi-dialog", HTMLDialogElement);
    const openButton = requireElement("button-open-midi", HTMLButtonElement);
    const anchor = requireElement("midi-anchor", HTMLElement);
    const closeButton = requireElement("midi-close", HTMLButtonElement);
    const tabList = requireElement("midi-tabs", HTMLElement);
    const notice = requireElement("midi-notice", HTMLElement);
    const noticeText = requireElement("midi-notice-text", HTMLElement);
    const connectButton = requireElement("midi-connect", HTMLButtonElement);
    /** @type {MidiState | null} */
    let shownMidi = null;
    /** @type {MidiDirection} */
    let shownDirection = "output";

    /**
     * @param {MidiDirection} direction
     * @returns {DirectionParts}
     */
    function buildDirection(direction) {
        const ports = requireElement(`midi-ports-${direction}`, HTMLElement);
        return {
            tab: requireElement(`midi-tab-${direction}`, HTMLButtonElement),
            ports,
            portList: createPortList({
                container: ports,
                groupName: `midi-port-${direction}`,
                onChoice: (portId) => midiActions.selectPort(direction, portId),
            }),
        };
    }

    /** @type {Readonly<Record<MidiDirection, DirectionParts>>} */
    const parts = Object.freeze({ output: buildDirection("output"), input: buildDirection("input") });
    const channelPads = createChannelPads({
        container: requireElement("midi-channels", HTMLElement),
        onChoice: midiActions.setChannel,
    });

    /**
     * @returns {void}
     */
    function placeNextToButton() {
        const position = placeDropDown(
            anchor.getBoundingClientRect(),
            { width: dialog.offsetWidth, height: dialog.offsetHeight },
            { width: window.innerWidth, height: window.innerHeight },
        );
        dialog.style.setProperty("--drop-left", `${position.left}px`);
        dialog.style.setProperty("--drop-top", `${position.top}px`);
    }

    /**
     * @returns {void}
     */
    function focusFirstChoice() {
        const { ports, portList } = parts[shownDirection];
        if (!ports.hidden) {
            portList.focus();
        } else if (!connectButton.hidden) {
            connectButton.focus();
        } else {
            closeButton.focus();
        }
    }

    /**
     * Shows the port list of the chosen tab, or the notice while the ports are out of reach.
     * @param {MidiState} midi
     * @returns {void}
     */
    function showDisplay(midi) {
        const midiNotice = describeMidiNotice(midi);
        notice.hidden = midiNotice === null;
        for (const direction of DIRECTIONS) {
            const { tab, ports, portList } = parts[direction];
            const shown = direction === shownDirection;
            tab.setAttribute("aria-selected", String(shown));
            tab.tabIndex = shown ? 0 : -1;
            tab.dataset.lamp = readPortLamp(midi, direction);
            ports.hidden = midiNotice !== null || !shown;
            if (midiNotice === null) {
                portList.show(listPortRows(midi, direction));
            }
        }
        if (midiNotice !== null) {
            showText(noticeText, midiNotice.text);
            connectButton.hidden = !midiNotice.offersSearch;
        }
        channelPads.show(midi.channel);
        channelPads.setDisabled(shownDirection !== "output");
    }

    /**
     * @param {MidiState} midi
     * @returns {void}
     */
    function showMidi(midi) {
        const heldFocus = dialog.contains(document.activeElement);
        const listWasHidden = parts[shownDirection].ports.hidden;
        const searchWasHidden = connectButton.hidden;
        openButton.dataset.lamp = readMidiLamp(midi);
        showDisplay(midi);
        const listHidden = parts[shownDirection].ports.hidden;
        if (heldFocus && (listHidden !== listWasHidden || connectButton.hidden !== searchWasHidden)) {
            focusFirstChoice();
        }
    }

    /**
     * @param {AppState} state
     * @returns {void}
     */
    function show(state) {
        if (state.midi !== shownMidi) {
            shownMidi = state.midi;
            showMidi(state.midi);
        }
    }

    /**
     * @param {MidiDirection} direction
     * @returns {void}
     */
    function showTab(direction) {
        if (direction === shownDirection) {
            return;
        }
        shownDirection = direction;
        showDisplay(store.getState().midi);
    }

    for (const direction of DIRECTIONS) {
        parts[direction].tab.addEventListener("click", () => showTab(direction));
    }
    tabList.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
            return;
        }
        event.preventDefault();
        const nextDirection = shownDirection === "output" ? "input" : "output";
        showTab(nextDirection);
        parts[nextDirection].tab.focus();
    });
    connectButton.addEventListener("click", midiActions.connect);
    closeButton.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
            dialog.close();
        }
    });
    window.addEventListener("resize", () => dialog.close());

    store.subscribe(show);
    show(store.getState());

    return {
        open() {
            dialog.showModal();
            placeNextToButton();
            focusFirstChoice();
        },
    };
}
