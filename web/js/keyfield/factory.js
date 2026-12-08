// @ts-check

import { buildKeyField } from "./keyfield.js";
import { LUMATONE_TILT, createLumatoneCells } from "./lumatone.js";
import { createRhombusCells } from "./rhombus.js";

/** @typedef {import("../config/loader.js").KeyFieldDefinition} KeyFieldDefinition */
/** @typedef {import("./keyfield.js").KeyField} KeyField */

const RHOMBUS_TILT = 0;

/**
 * Builds the key field described by a configuration entry.
 * @param {KeyFieldDefinition} definition
 * @returns {KeyField}
 */
export function createKeyField(definition) {
    if (definition.type === "lumatone") {
        return buildKeyField(definition.type, createLumatoneCells(), LUMATONE_TILT);
    }
    return buildKeyField(
        definition.type,
        createRhombusCells(definition.rows, definition.columns),
        RHOMBUS_TILT,
    );
}
