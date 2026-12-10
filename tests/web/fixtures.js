import { createKeyField } from "../../web/js/keyfield/factory.js";

/** @typedef {import("../../web/js/config/loader.js").AppConfig} AppConfig */

export const SMALL_FIELD_DEFINITION = Object.freeze({
    type: "rhombus",
    rows: 3,
    columns: 3,
    coefficients: /** @type {[number, number]} */ ([1, -1]),
});

export const SMALL_FIELD = createKeyField(SMALL_FIELD_DEFINITION);

export const LUMATONE_FIELD = createKeyField({ type: "lumatone", coefficients: [1, -2] });

export const SMALL_FIELD_CENTER = SMALL_FIELD.cells.findIndex((cell) => cell.row === 1 && cell.column === 1);

/**
 * A complete, valid configuration for the small field, written as the
 * configuration file would hold it.
 * @returns {Record<string, unknown>}
 */
export function readRawConfig() {
    return {
        activeKeyField: "small",
        keyFields: { small: { ...SMALL_FIELD_DEFINITION, coefficients: [1, -1] } },
        rule: "3,4;2",
        intervals: [2, 2, 3],
        centerNote: 60,
        randomDensity: 0.25,
        tempo: 60,
        arpeggio: 0,
        samplesDirectory: "samples/",
        instrument: "piano",
        historyLimit: 50,
        startPattern: "empty",
        noteLabels: "auto",
        standbyBrightness: 0.1,
        pitchClassColors: Array.from({ length: 12 }, () => "#a0b0c0"),
    };
}
