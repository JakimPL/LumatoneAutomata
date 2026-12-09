// @ts-check

import { MAXIMUM_NEIGHBOR_COUNT, RULE_PARTS } from "../../automaton/rules.js";
import { createRulePicture } from "./rulePicture.js";
import { describeRuleCase } from "./ruleWording.js";

/** @typedef {import("../../automaton/rules.js").Rule} Rule */
/** @typedef {import("../../automaton/rules.js").RulePart} RulePart */

/**
 * One situation a rule decides: a lit key ("survive") or a dark key ("born")
 * with a number of lit neighbors.
 * @typedef {Object} RuleCase
 * @property {RulePart} part
 * @property {number} count
 */

/**
 * @typedef {Object} RulePicker
 * @property {(rule: Rule, currentCase: RuleCase | null) => void} show
 *   Lights the lamps of the cases that leave the key lit and rings the current case.
 * @property {(ruleCase: RuleCase) => string} describe Returns the shown outcome of a case in plain words.
 */

/**
 * Builds the bank of lamp buttons that shows a rule case by case: one row for
 * a lit key, one for a dark key, one button per number of lit neighbors. A lit
 * lamp means the key is lit after the next step.
 * @param {Object} parts
 * @param {HTMLElement} parts.counts Receives the column numbers.
 * @param {Readonly<Record<RulePart, HTMLElement>>} parts.rows Receive the buttons of each rule part.
 * @param {(ruleCase: RuleCase) => void} parts.onToggle
 * @returns {RulePicker}
 */
export function createRulePicker({ counts, rows, onToggle }) {
    /** @type {Record<RulePart, HTMLButtonElement[]>} */
    const buttons = { survive: [], born: [] };
    /** @type {Rule | null} */
    let shownRule = null;
    /** @type {HTMLButtonElement | null} */
    let ringedButton = null;

    for (let count = 0; count <= MAXIMUM_NEIGHBOR_COUNT; count += 1) {
        const number = document.createElement("span");
        number.textContent = String(count);
        counts.append(number);
    }

    for (const part of RULE_PARTS) {
        for (let count = 0; count <= MAXIMUM_NEIGHBOR_COUNT; count += 1) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "cap-button cap-button--lamp";
            button.append(createRulePicture(count, part === "survive"));
            button.addEventListener("click", () => onToggle({ part, count }));
            rows[part].append(button);
            buttons[part].push(button);
        }
    }

    /**
     * @param {Rule} rule
     * @returns {void}
     */
    function showRule(rule) {
        for (const part of RULE_PARTS) {
            buttons[part].forEach((button, count) => {
                const lit = rule[part].has(count);
                const description = describeRuleCase(part, count, lit);
                button.setAttribute("aria-pressed", String(lit));
                button.setAttribute("aria-label", description);
                button.dataset.help = description;
            });
        }
    }

    /**
     * @param {HTMLButtonElement | null} button
     * @returns {void}
     */
    function ring(button) {
        if (button === ringedButton) {
            return;
        }
        ringedButton?.removeAttribute("data-current");
        button?.setAttribute("data-current", "true");
        ringedButton = button;
    }

    return {
        show(rule, currentCase) {
            if (rule !== shownRule) {
                shownRule = rule;
                showRule(rule);
            }
            ring(currentCase === null ? null : buttons[currentCase.part][currentCase.count]);
        },
        describe({ part, count }) {
            return String(buttons[part][count].dataset.help);
        },
    };
}
