// @ts-check

import { RULE_PARTS } from "../../automaton/rules.js";
import { formatMessage, getMessage } from "../../messages.js";

/** @typedef {import("../../automaton/rules.js").Rule} Rule */
/** @typedef {import("../../automaton/rules.js").RulePart} RulePart */
/** @typedef {import("../../messages.js").MessageKey} MessageKey */

/**
 * @typedef {Object} PartWording
 * @property {MessageKey} some Sentence for a part with at least one count.
 * @property {MessageKey} none Sentence for a part with no counts.
 * @property {MessageKey} lit Sentence for one count that leaves the key lit.
 * @property {MessageKey} dark Sentence for one count that leaves the key dark.
 */

/** @type {Readonly<Record<RulePart, PartWording>>} */
const WORDING = {
    survive: {
        some: "settings.rule.survive",
        none: "settings.rule.surviveNever",
        lit: "settings.rule.case.surviveOn",
        dark: "settings.rule.case.surviveOff",
    },
    born: {
        some: "settings.rule.born",
        none: "settings.rule.bornNever",
        lit: "settings.rule.case.bornOn",
        dark: "settings.rule.case.bornOff",
    },
};

/**
 * @param {readonly number[]} counts Neighbor counts in ascending order, at least one.
 * @returns {string} A phrase such as "1 lit key" or "2, 3 or 4 lit keys".
 */
function describeNeighbors(counts) {
    if (counts.length === 1 && counts[0] === 1) {
        return getMessage("settings.rule.neighbors.one");
    }
    const leading = counts.slice(0, -1).join(getMessage("settings.rule.listSeparator"));
    const last = String(counts[counts.length - 1]);
    return formatMessage("settings.rule.neighbors.many", {
        counts: leading === "" ? last : `${leading}${getMessage("settings.rule.listFinalSeparator")}${last}`,
    });
}

/**
 * @param {Rule} rule
 * @returns {string} The whole rule in plain words.
 */
export function describeRule(rule) {
    return RULE_PARTS.map((part) => {
        const counts = [...rule[part]].sort((first, second) => first - second);
        return counts.length === 0
            ? getMessage(WORDING[part].none)
            : formatMessage(WORDING[part].some, { neighbors: describeNeighbors(counts) });
    }).join(" ");
}

/**
 * @param {RulePart} part
 * @param {number} count Number of lit neighbors.
 * @param {boolean} lit Whether the key is lit after the next step.
 * @returns {string} One case of the rule in plain words.
 */
export function describeRuleCase(part, count, lit) {
    return formatMessage(lit ? WORDING[part].lit : WORDING[part].dark, { neighbors: describeNeighbors([count]) });
}
