// @ts-check

import { listLitCells } from "../automaton/grid.js";

/** @typedef {import("../config/loader.js").KeyFieldDefinition} KeyFieldDefinition */
/** @typedef {import("../keyfield/keyfield.js").KeyField} KeyField */
/** @typedef {import("../state/appState.js").Settings} Settings */

const JSON_INDENT = 4;

/**
 * Writes the lit keys as a Python list of (row, column) pairs.
 * @param {KeyField} keyField
 * @param {Uint8Array} cells
 * @returns {string}
 */
export function formatLitKeys(keyField, cells) {
    const pairs = listLitCells(cells).map((index) => {
        const { row, column } = keyField.cells[index];
        return `(${row}, ${column})`;
    });
    return `[${pairs.join(", ")}]`;
}

/**
 * Writes the key field, scale, mapping, rule and lit keys as JSON. Rhombus
 * setups carry the rows and columns the notebook expects.
 * @param {KeyFieldDefinition} definition
 * @param {KeyField} keyField
 * @param {Settings} settings
 * @param {Uint8Array} cells
 * @returns {string}
 */
export function formatSetup(definition, keyField, settings, cells) {
    const shape = definition.type === "rhombus" ? { rows: definition.rows, columns: definition.columns } : {};
    return JSON.stringify(
        {
            keyField: definition.type,
            ...shape,
            intervals: settings.intervals,
            coefficients: settings.coefficients,
            rule: settings.rule,
            notes: listLitCells(cells).map((index) => [keyField.cells[index].row, keyField.cells[index].column]),
        },
        null,
        JSON_INDENT,
    );
}
