// @ts-check

import { formatRule, parseRule, toggleRuleCount } from "../../automaton/rules.js";
import { requireElement, showText } from "../dom.js";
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
 * Connects the bank of example buttons that sets the rule case by case. Each
 * press is reported at once as the new rule.
 * @param {Object} options
 * @param {(ruleText: string) => void} options.onRule
 * @returns {RuleField}
 */
export function createRuleField({ onRule }) {
    const note = requireElement("rule-note", HTMLElement);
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

    return {
        show(nextRuleText, nextCase) {
            if (nextRuleText !== ruleText) {
                ruleText = nextRuleText;
                rule = parseRule(ruleText);
                ruleDescription = describeRule(rule);
                showText(note, ruleDescription);
            }
            currentCase = nextCase;
            picker.show(rule, currentCase);
        },
        summarize() {
            return currentCase === null ? ruleDescription : picker.describe(currentCase);
        },
    };
}
