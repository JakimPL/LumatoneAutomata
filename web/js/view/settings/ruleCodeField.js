// @ts-check

import { RuleSyntaxError, parseRule } from "../../automaton/rules.js";
import { getMessage } from "../../messages.js";
import { requireElement } from "../dom.js";
import { reportsError, showFieldError, showFieldNote, withdrawFieldError } from "./fieldNote.js";
import { describeRule } from "./ruleWording.js";

/** @typedef {import("../../automaton/rules.js").Rule} Rule */

/**
 * @typedef {Object} RuleCodeField
 * @property {(ruleText: string) => void} show Shows the rule in force as text and in plain words.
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
 * Connects the entry that sets the rule as text, such as `3,4;2`. Each valid
 * text is reported at once; a text that is not a rule shows how to correct it
 * and leaves the rule in force. Leaving the entry brings back the rule in
 * force.
 * @param {Object} options
 * @param {(ruleText: string) => void} options.onRule
 * @returns {RuleCodeField}
 */
export function createRuleCodeField({ onRule }) {
    const input = requireElement("setting-rule", HTMLInputElement);
    const note = requireElement("setting-rule-note", HTMLElement);
    let ruleText = "";
    let ruleDescription = "";

    /**
     * @returns {void}
     */
    function showRuleInForce() {
        if (document.activeElement !== input && input.value !== ruleText) {
            input.value = ruleText;
        }
        if (!reportsError(note)) {
            showFieldNote(note, ruleDescription);
        }
    }

    input.addEventListener("input", () => {
        const text = input.value.trim();
        if (readRule(text) === null) {
            showFieldError(note, getMessage("settings.rule.invalid"));
            return;
        }
        withdrawFieldError(input);
        onRule(text);
    });

    input.addEventListener("blur", () => {
        withdrawFieldError(input);
        showRuleInForce();
    });

    return {
        show(nextRuleText) {
            if (nextRuleText !== ruleText) {
                ruleText = nextRuleText;
                ruleDescription = describeRule(parseRule(ruleText));
            }
            showRuleInForce();
        },
    };
}
