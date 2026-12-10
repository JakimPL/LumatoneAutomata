// @ts-check

import { INSTRUMENTS, INSTRUMENT_FAMILIES, isInstrumentId } from "../../audio/instruments.js";
import { getMessage } from "../../messages.js";

/** @typedef {import("../../audio/instruments.js").Instrument} Instrument */
/** @typedef {import("../../audio/instruments.js").InstrumentFamily} InstrumentFamily */
/** @typedef {import("../../audio/instruments.js").InstrumentId} InstrumentId */
/** @typedef {import("../../messages.js").MessageKey} MessageKey */
/** @typedef {import("../../state/appState.js").SoundState} SoundState */

/**
 * @typedef {Object} SoundList
 * @property {(sound: SoundState) => void} show Marks the chosen instrument and the progress of the one loading.
 * @property {() => void} focus Moves keyboard focus to the chosen instrument.
 */

/** @type {Readonly<Record<InstrumentFamily, MessageKey>>} */
const FAMILY_NAMES = Object.freeze({
    keys: "instrument.family.keys",
    plucked: "instrument.family.plucked",
    mallets: "instrument.family.mallets",
    synth: "instrument.family.synth",
});

const GROUP_NAME = "sound-instrument";
const CHOSEN_CLASS = "is-chosen";
const LOADING_CLASS = "is-loading";

/**
 * @param {Instrument} instrument
 * @returns {HTMLLabelElement} A lamp line that chooses the instrument.
 */
function buildRow(instrument) {
    const row = document.createElement("label");
    row.className = "sound-row";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = GROUP_NAME;
    input.value = instrument.id;
    const name = document.createElement("span");
    name.textContent = getMessage(instrument.name);
    row.append(input, name);
    return row;
}

/**
 * @param {InstrumentFamily} family
 * @returns {HTMLElement} A column headed by the family's name, holding its instruments.
 */
function buildFamily(family) {
    const column = document.createElement("div");
    column.className = "sound-family";
    column.setAttribute("role", "group");
    column.setAttribute("aria-label", getMessage(FAMILY_NAMES[family]));
    const heading = document.createElement("span");
    heading.className = "sound-family__name";
    heading.setAttribute("aria-hidden", "true");
    heading.textContent = getMessage(FAMILY_NAMES[family]);
    column.append(heading, ...INSTRUMENTS.filter((instrument) => instrument.family === family).map(buildRow));
    return column;
}

/**
 * @returns {number} The instrument count of the largest family; every column keeps room for that many lines.
 */
function countLargestFamily() {
    return Math.max(
        ...INSTRUMENT_FAMILIES.map((family) => INSTRUMENTS.filter((instrument) => instrument.family === family).length),
    );
}

/**
 * Builds the instrument choice as one column of lamp lines per family, a
 * single group of choices the arrow keys walk through.
 * @param {Object} parts
 * @param {HTMLElement} parts.container Receives the columns.
 * @param {(id: InstrumentId) => void} parts.onChoice Receives every pick, also of the instrument chosen already.
 * @returns {SoundList}
 */
export function createSoundList({ container, onChoice }) {
    container.style.setProperty("--sound-rows", String(countLargestFamily()));
    container.replaceChildren(...INSTRUMENT_FAMILIES.map(buildFamily));
    const inputs = Array.from(container.querySelectorAll("input"));

    container.addEventListener("click", (event) => {
        const target = event.target;
        if (target instanceof HTMLInputElement && isInstrumentId(target.value)) {
            onChoice(target.value);
        }
    });

    return {
        show(sound) {
            for (const input of inputs) {
                const row = input.parentElement;
                const chosen = input.value === sound.chosen;
                const loading = input.value === sound.loading;
                if (input.checked !== chosen) {
                    input.checked = chosen;
                }
                row?.classList.toggle(CHOSEN_CLASS, chosen);
                row?.classList.toggle(LOADING_CLASS, loading);
                if (loading) {
                    row?.style.setProperty("--progress", String(sound.progress));
                }
            }
        },
        focus() {
            (inputs.find((input) => input.checked) ?? inputs[0])?.focus();
        },
    };
}
