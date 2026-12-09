// @ts-check

/**
 * Neighbor counts that keep a lit key lit and that light a dark key.
 * @typedef {Object} Rule
 * @property {ReadonlySet<number>} survive
 * @property {ReadonlySet<number>} born
 */

/** @typedef {"survive" | "born"} RulePart */

export const MAXIMUM_NEIGHBOR_COUNT = 6;
/** @type {readonly RulePart[]} */
export const RULE_PARTS = ["survive", "born"];
const SINGLE_COUNT_PATTERN = /^\d+$/;
const COUNT_RANGE_PATTERN = /^(\d+)-(\d+)$/;

export class RuleSyntaxError extends Error {}

/**
 * @param {string} text Comma-separated counts and ranges, such as "1,3-5".
 * @returns {Set<number>}
 */
function parseCounts(text) {
    /** @type {Set<number>} */
    const counts = new Set();
    for (const element of text.split(",").map((part) => part.trim())) {
        if (element === "") {
            continue;
        }
        const range = COUNT_RANGE_PATTERN.exec(element);
        const first = range ? Number(range[1]) : Number(element);
        const last = range ? Number(range[2]) : Number(element);
        if ((!range && !SINGLE_COUNT_PATTERN.test(element)) || first > last || last > MAXIMUM_NEIGHBOR_COUNT) {
            throw new RuleSyntaxError(`"${element}" is not a neighbor count from 0 to ${MAXIMUM_NEIGHBOR_COUNT}.`);
        }
        for (let count = first; count <= last; count += 1) {
            counts.add(count);
        }
    }
    return counts;
}

/**
 * Parses a rule written as "survive;born", for example "3,4;2".
 * @param {string} text
 * @returns {Rule}
 * @throws {RuleSyntaxError} When the text has a different shape or a count outside 0 to 6.
 */
export function parseRule(text) {
    const parts = text.split(";");
    if (parts.length !== 2) {
        throw new RuleSyntaxError("A rule has two lists of counts separated by a semicolon.");
    }
    return { survive: parseCounts(parts[0]), born: parseCounts(parts[1]) };
}

/**
 * Writes a rule as "survive;born" with every count listed, for example "3,4;2".
 * @param {Rule} rule
 * @returns {string}
 */
export function formatRule(rule) {
    return [rule.survive, rule.born]
        .map((counts) => [...counts].sort((first, second) => first - second).join(","))
        .join(";");
}

/**
 * Returns the rule with one neighbor count switched in one of its two parts.
 * @param {Rule} rule
 * @param {RulePart} part
 * @param {number} count
 * @returns {Rule}
 */
export function toggleRuleCount(rule, part, count) {
    const counts = new Set(rule[part]);
    if (!counts.delete(count)) {
        counts.add(count);
    }
    return { ...rule, [part]: counts };
}

/**
 * Decides whether a key is lit in the next generation.
 * @param {Rule} rule
 * @param {boolean} lit
 * @param {number} litNeighborCount
 * @returns {boolean}
 */
export function applyRule(rule, lit, litNeighborCount) {
    return lit ? rule.survive.has(litNeighborCount) : rule.born.has(litNeighborCount);
}
