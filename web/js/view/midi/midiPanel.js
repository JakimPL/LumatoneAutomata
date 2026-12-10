// @ts-check

import { requireElement, showText } from "../dom.js";
import { createChannelPads } from "./channelPads.js";
import { placeDropDown } from "./dropDownPlacement.js";
import { describeMidiNotice, listPortRows, readMidiLamp } from "./midiWording.js";
import { createPortList } from "./portList.js";

/** @typedef {import("../../state/appState.js").AppState} AppState */
/** @typedef {import("../../state/appState.js").MidiState} MidiState */
/** @typedef {import("../../state/midiActions.js").MidiActions} MidiActions */
/** @typedef {import("../../state/store.js").Store<AppState>} AppStore */

/**
 * @typedef {Object} MidiPanel
 * @property {() => void} open Opens the MIDI output panel next to its button.
 */

/**
 * Connects the MIDI output on the instrument: the lamp button on the panel
 * and the drop-down it opens, with the port list, the search for devices and
 * the channel. The drop-down keeps one size in every state.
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
    const ports = requireElement("midi-ports", HTMLElement);
    const notice = requireElement("midi-notice", HTMLElement);
    const noticeText = requireElement("midi-notice-text", HTMLElement);
    const connectButton = requireElement("midi-connect", HTMLButtonElement);
    /** @type {MidiState | null} */
    let shownMidi = null;

    const portList = createPortList({ container: ports, onChoice: midiActions.selectPort });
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
        if (!ports.hidden) {
            portList.focus();
        } else if (!connectButton.hidden) {
            connectButton.focus();
        } else {
            closeButton.focus();
        }
    }

    /**
     * @param {MidiState} midi
     * @returns {void}
     */
    function showMidi(midi) {
        const midiNotice = describeMidiNotice(midi);
        const heldFocus = dialog.contains(document.activeElement);
        const listWasHidden = ports.hidden;
        const searchWasHidden = connectButton.hidden;
        openButton.dataset.lamp = readMidiLamp(midi);
        ports.hidden = midiNotice !== null;
        notice.hidden = midiNotice === null;
        if (midiNotice === null) {
            portList.show(listPortRows(midi));
        } else {
            showText(noticeText, midiNotice.text);
            connectButton.hidden = !midiNotice.offersSearch;
        }
        channelPads.show(midi.channel);
        if (heldFocus && (ports.hidden !== listWasHidden || connectButton.hidden !== searchWasHidden)) {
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
