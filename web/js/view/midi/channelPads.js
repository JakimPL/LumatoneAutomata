// @ts-check

import { MIDI_CHANNEL_COUNT } from "../../midi/schedule.js";
import { formatMessage } from "../../messages.js";

/**
 * @typedef {Object} ChannelPads
 * @property {(channel: number) => void} show Lights the lamp of the channel in use.
 * @property {(disabled: boolean) => void} setDisabled Takes the buttons out of use, or back into use.
 */

const PADS_PER_ROW = 8;

/**
 * Builds the bank of lamp buttons that chooses the MIDI channel: one button
 * per channel, numbered from 1 as on instruments.
 * @param {Object} parts
 * @param {HTMLElement} parts.container Receives the rows of buttons.
 * @param {(channel: number) => void} parts.onChoice Receives the channel, counted from 0.
 * @returns {ChannelPads}
 */
export function createChannelPads({ container, onChoice }) {
    /** @type {HTMLButtonElement[]} */
    const pads = [];
    /** @type {number | null} */
    let shownChannel = null;

    for (let channel = 0; channel < MIDI_CHANNEL_COUNT; channel += 1) {
        if (channel % PADS_PER_ROW === 0) {
            const row = document.createElement("div");
            row.className = "pill midi-channel__row";
            container.append(row);
        }
        const pad = document.createElement("button");
        const number = document.createElement("span");
        number.textContent = String(channel + 1);
        pad.type = "button";
        pad.className = "cap-button cap-button--lamp";
        pad.setAttribute("aria-pressed", "false");
        pad.setAttribute("aria-label", formatMessage("midi.channel.label", { channel: channel + 1 }));
        pad.append(number);
        pad.addEventListener("click", () => onChoice(channel));
        container.lastElementChild?.append(pad);
        pads.push(pad);
    }

    return {
        show(channel) {
            if (channel === shownChannel) {
                return;
            }
            shownChannel = channel;
            pads.forEach((pad, index) => pad.setAttribute("aria-pressed", String(index === channel)));
        },
        setDisabled(disabled) {
            pads.forEach((pad) => {
                pad.disabled = disabled;
            });
        },
    };
}
