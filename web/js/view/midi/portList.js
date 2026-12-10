// @ts-check

/** @typedef {import("./midiWording.js").PortRow} PortRow */

/**
 * @typedef {Object} PortList
 * @property {(rows: PortRow[]) => void} show Shows the lines and marks the chosen one.
 * @property {() => void} focus Moves keyboard focus to the chosen line.
 */

const NO_PORT_VALUE = "";
const ROW_CLASS = "midi-port";
const ALERT_CLASS = "midi-port--alert";
const CHOSEN_CLASS = "is-chosen";

/**
 * @param {PortRow[]} rows
 * @returns {string} A text that changes exactly when the lines need building again.
 */
function describeStructure(rows) {
    return JSON.stringify(rows.map((row) => [row.text, row.portId, row.selectable, row.alert]));
}

/**
 * @param {PortRow} row
 * @returns {boolean} Whether the line holds the choice in force. A line that needs the person stays open to another try.
 */
function holdsChoice(row) {
    return row.chosen && !row.alert;
}

/**
 * @param {PortRow} row
 * @param {string} groupName Name shared by the choices of one list.
 * @returns {HTMLElement} A line the person can choose, or a plain line.
 */
function buildRow(row, groupName) {
    const element = document.createElement(row.selectable ? "label" : "p");
    const text = document.createElement("span");
    text.textContent = row.text;
    element.className = ROW_CLASS;
    element.classList.toggle(ALERT_CLASS, row.alert);
    if (row.selectable) {
        const input = document.createElement("input");
        input.type = "radio";
        input.name = groupName;
        input.value = row.portId ?? NO_PORT_VALUE;
        element.append(input);
    } else {
        const lamp = document.createElement("span");
        lamp.className = "midi-port__lamp";
        element.append(lamp);
    }
    element.append(text);
    return element;
}

/**
 * Builds the list of MIDI ports as a group of lamp lines, one choice at a
 * time. Keyboard focus stays on its line while ports come and go.
 * @param {Object} parts
 * @param {HTMLElement} parts.container Receives the lines.
 * @param {string} parts.groupName Name shared by the choices of this list, unique on the page.
 * @param {(portId: string | null) => void} parts.onChoice
 * @returns {PortList}
 */
export function createPortList({ container, groupName, onChoice }) {
    let shownStructure = "";

    container.addEventListener("change", (event) => {
        if (event.target instanceof HTMLInputElement) {
            onChoice(event.target.value === NO_PORT_VALUE ? null : event.target.value);
        }
    });

    /**
     * @returns {HTMLInputElement | null} The chosen line, or the first one when the choice is a plain line.
     */
    function findFocusTarget() {
        return container.querySelector("input:checked") ?? container.querySelector("input");
    }

    /**
     * @returns {string | null} The value of the line that holds keyboard focus, or null.
     */
    function readFocusedValue() {
        const focused = document.activeElement;
        return focused instanceof HTMLInputElement && container.contains(focused) ? focused.value : null;
    }

    /**
     * @param {string} value
     * @returns {HTMLInputElement | undefined} The line of the given value.
     */
    function findLine(value) {
        return Array.from(container.querySelectorAll("input")).find((input) => input.value === value);
    }

    return {
        show(rows) {
            const structure = describeStructure(rows);
            const rebuilds = structure !== shownStructure;
            const focusedValue = readFocusedValue();
            if (rebuilds) {
                shownStructure = structure;
                container.replaceChildren(...rows.map((row) => buildRow(row, groupName)));
            }
            rows.forEach((row, index) => {
                const element = container.children[index];
                const input = element.querySelector("input");
                element.classList.toggle(CHOSEN_CLASS, row.chosen);
                if (input !== null && input.checked !== holdsChoice(row)) {
                    input.checked = holdsChoice(row);
                }
            });
            if (rebuilds && focusedValue !== null) {
                (findLine(focusedValue) ?? findFocusTarget())?.focus();
            }
        },
        focus() {
            findFocusTarget()?.focus();
        },
    };
}
