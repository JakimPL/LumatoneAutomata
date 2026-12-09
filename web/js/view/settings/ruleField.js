// @ts-check

import { RuleSyntaxError, formatRule, parseRule, toggleRuleCount } from "../../automaton/rules.js";
import { getMessage } from "../../messages.js";
import { requireElement } from "../dom.js";
import { reportsError, showFieldError, showFieldNote, withdrawFieldError } from "./fieldNote.js";
import { createRulePicker } from "./rulePicker.js";
import { describeRule } from "./ruleWording.js";

/** @typedef {import("../../automaton/rules.js").Rule} Rule */
/** @typedef {import("./rulePicker.js").RuleCase} RuleCase */

/**
 * @typedef {Object} RuleField
 * @property {(ruleText: string, currentCase: RuleCase | null) => void} show
 *   Shows the rule in force and rings the case that applies to the key under the pointer.
 * @property {() => string} summarize
 *   Returns the ringed case in plain words, or the whole rule when no case is ringed.
 */

/**
 * @param {string} text
 * @returns {Rule | null} The rule the text spells, when it is a valid rule.
 */
function readRule(text) {
    try {
        return parseRule(text);
    } catch (error) {
        if (!(error instanceof RuleSyntaxError)) {
            throw error;
        }
        return null;
    }
}

/**
 * Connects the two ways of setting the rule: the bank of example buttons and
 * the code field. Each valid change is reported at once; a code that is not a
 * rule shows how to correct it and leaves the rule in force.
 * @param {Object} options
 * @param {(ruleText: string) => void} options.onRule
 * @param {() => void} options.onNote Called when the field's explanation changes by typing.
 * @returns {RuleField}
 */
export function createRuleField({ onRule, onNote }) {
    const codeInput = requireElement("setting-rule", HTMLInputElement);
    const note = requireElement("setting-rule-note", HTMLElement);
    let ruleText = "";
    /** @type {Rule} */
    let rule = { survive: new Set(), born: new Set() };
    let ruleDescription = "";
    /** @type {RuleCase | null} */
    let currentCase = null;

    const picker = createRulePicker({
        counts: requireElement("rule-counts", HTMLElement),
        rows: {
            survive: requireElement("rule-row-survive", HTMLElement),
            born: requireElement("rule-row-born", HTMLElement),
        },
        onToggle: ({ part, count }) => onRule(formatRule(toggleRuleCount(rule, part, count))),
    });

    codeInput.addEventListener("input", () => {
        const text = codeInput.value.trim();
        if (readRule(text) === null) {
            showFieldError(note, getMessage("settings.rule.invalid"));
            onNote();
            return;
        }
        withdrawFieldError(codeInput);
        onRule(text);
    });

    return {
        show(nextRuleText, nextCase) {
            if (nextRuleText !== ruleText) {
                ruleText = nextRuleText;
                rule = parseRule(ruleText);
                ruleDescription = describeRule(rule);
            }
            currentCase = nextCase;
            if (document.activeElement !== codeInput && codeInput.value !== ruleText) {
                codeInput.value = ruleText;
            }
            if (!reportsError(note)) {
                showFieldNote(note, ruleDescription);
            }
            picker.show(rule, currentCase);
        },
        summarize() {
            return currentCase === null ? ruleDescription : picker.describe(currentCase);
        },
    };
}
