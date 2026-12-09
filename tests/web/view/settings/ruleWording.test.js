import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseRule } from "../../../../web/js/automaton/rules.js";
import { formatMessage, getMessage } from "../../../../web/js/messages.js";
import { describeRule, describeRuleCase } from "../../../../web/js/view/settings/ruleWording.js";

describe("describeRule", () => {
    it("words a rule with empty parts", () => {
        assert.equal(
            describeRule(parseRule(";")),
            `${getMessage("settings.rule.surviveNever")} ${getMessage("settings.rule.bornNever")}`,
        );
    });

    it("lists several counts with a final separator", () => {
        const counts = `2${getMessage("settings.rule.listSeparator")}3${getMessage("settings.rule.listFinalSeparator")}4`;
        const neighbors = formatMessage("settings.rule.neighbors.many", { counts });
        assert.ok(describeRule(parseRule("2-4;1")).startsWith(formatMessage("settings.rule.survive", { neighbors })));
    });
});

describe("describeRuleCase", () => {
    it("uses the singular wording for one neighbor", () => {
        assert.equal(
            describeRuleCase("born", 1, true),
            formatMessage("settings.rule.case.bornOn", { neighbors: getMessage("settings.rule.neighbors.one") }),
        );
    });
});
