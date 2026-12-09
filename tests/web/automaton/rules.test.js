import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    RuleSyntaxError,
    applyRule,
    formatRule,
    parseRule,
    toggleRuleCount,
} from "../../../web/js/automaton/rules.js";

describe("parseRule", () => {
    it("reads single counts and ranges", () => {
        const rule = parseRule("2-4;1, 6");
        assert.deepEqual([...rule.survive], [2, 3, 4]);
        assert.deepEqual([...rule.born], [1, 6]);
    });

    it("reads empty parts as no counts", () => {
        const rule = parseRule(";");
        assert.equal(rule.survive.size, 0);
        assert.equal(rule.born.size, 0);
    });

    for (const text of ["3,4", "1;2;3", "9;2", "x;2", "4-2;1", "3;-1"]) {
        it(`rejects "${text}"`, () => {
            assert.throws(() => parseRule(text), RuleSyntaxError);
        });
    }
});

describe("formatRule", () => {
    it("lists every count in ascending order", () => {
        assert.equal(formatRule(parseRule("4,2-3;1,0")), "2,3,4;0,1");
    });

    it("writes text that parses back to the same rule", () => {
        const rule = parseRule("1,5;0,3-4");
        assert.deepEqual(parseRule(formatRule(rule)), rule);
    });
});

describe("toggleRuleCount", () => {
    it("adds a missing count and removes a present one", () => {
        const rule = parseRule("3;2");
        assert.equal(formatRule(toggleRuleCount(rule, "survive", 4)), "3,4;2");
        assert.equal(formatRule(toggleRuleCount(rule, "born", 2)), "3;");
    });

    it("leaves the original rule unchanged", () => {
        const rule = parseRule("3;2");
        toggleRuleCount(rule, "survive", 4);
        assert.equal(formatRule(rule), "3;2");
    });
});

describe("applyRule", () => {
    const rule = parseRule("3;2");

    it("keeps a lit key lit only for survival counts", () => {
        assert.equal(applyRule(rule, true, 3), true);
        assert.equal(applyRule(rule, true, 2), false);
    });

    it("lights a dark key only for birth counts", () => {
        assert.equal(applyRule(rule, false, 2), true);
        assert.equal(applyRule(rule, false, 3), false);
    });
});
