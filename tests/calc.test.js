// Run with: node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_PARAMS, EUR_TO_BGN, PERIOD_PRESETS, calcCivilFromGross,
  calcEmploymentFromGross, calcEmploymentFromNet, calcSolFromIncome, toBgn, toEur,
} from "../js/calc.js";

test("converts between EUR and BGN using fixed peg", () => {
  assert.ok(Math.abs(toBgn(1000) - 1000 * EUR_TO_BGN) < 1e-6);
  assert.ok(Math.abs(toEur(toBgn(1234.56)) - 1234.56) < 1e-6);
});

test("uses verified 2026 and 2027 thresholds", () => {
  assert.equal(PERIOD_PRESETS["2026-h1"].maxInsIncomeEur, 2111.64);
  assert.equal(PERIOD_PRESETS["2026-h1"].minSolInsEur, 550.66);
  assert.equal(PERIOD_PRESETS["2026-h2"].maxInsIncomeEur, 2300.0);
  assert.equal(PERIOD_PRESETS["2026-h2"].minSolInsEur, 620.2);
  assert.equal(PERIOD_PRESETS["2027"].maxInsIncomeEur, 2400.0);
  assert.equal(PERIOD_PRESETS["2027"].minSolInsEur, 660.0);
  assert.equal(PERIOD_PRESETS["2027"].minWageEur, 660.0);
});

test("calculates employment gross -> net and employer cost consistently", () => {
  const res = calcEmploymentFromGross(1000, { bornAfter1959: true }, DEFAULT_PARAMS);
  assert.equal(res.empTotalIns, 137.8);
  assert.equal(res.taxBase, 862.2);
  assert.equal(res.incomeTax, 86.22);
  assert.equal(res.net, 775.98);
  assert.equal(res.erTotalIns, 191.2);
  assert.equal(res.employerCost, 1191.2);
});

test("caps insurance base at 2400 EUR (2027)", () => {
  const res = calcEmploymentFromGross(4000, { bornAfter1959: true }, DEFAULT_PARAMS);
  assert.equal(res.capped, true);
  assert.equal(res.insBase, 2400.0);
});

test("reverses net -> gross accurately to within 0.02 EUR", () => {
  for (const target of [800, 1500, 2500, 4500]) {
    const res = calcEmploymentFromNet(target, { bornAfter1959: true }, DEFAULT_PARAMS);
    assert.ok(Math.abs(res.net - target) <= 0.02, `target=${target} got=${res.net}`);
  }
});

test("calculates civil contract with normative recognized expenses", () => {
  const res = calcCivilFromGross(1000, { expenseRate: 0.25, bornAfter1959: true }, DEFAULT_PARAMS);
  assert.equal(res.recognizedExpenses, 250);
  assert.equal(res.insBase, 750);
  assert.ok(res.net > 775.98);
});

test("calculates self-employed (СОЛ) with 27.8% without ОЗМ and 31.3% with ОЗМ", () => {
  const noOzm = calcSolFromIncome(2000, { expenseRate: 0.25, bornAfter1959: true, includeOzm: false, equalize: true }, DEFAULT_PARAMS);
  assert.equal(noOzm.insBase, 1500);
  assert.ok(Math.abs(noOzm.totalRate - 0.278) < 1e-6);
  assert.equal(noOzm.empTotalIns, 417); // 27.8% of 1500
  assert.equal(noOzm.taxBase, 1083);
  assert.equal(noOzm.incomeTax, 108.3);
  assert.equal(noOzm.net, 1474.7);

  const withOzm = calcSolFromIncome(2000, { expenseRate: 0.25, bornAfter1959: true, includeOzm: true, equalize: true }, DEFAULT_PARAMS);
  assert.ok(Math.abs(withOzm.totalRate - 0.313) < 1e-6);
  assert.equal(withOzm.empTotalIns, 469.5); // 31.3% of 1500
});

test("flags annual equalization when СОЛ pays advance on minimum base (2027)", () => {
  const res = calcSolFromIncome(2000, { expenseRate: 0.25, equalize: false }, DEFAULT_PARAMS);
  assert.equal(res.insBase, 660.0);
  assert.equal(res.empTotalIns, 183.48); // 27.8% of 660 EUR
  assert.equal(res.equalizedBase, 1500);
  assert.equal(res.needsEqualization, true);

  const ozm = calcSolFromIncome(2000, { expenseRate: 0.25, equalize: false, includeOzm: true }, DEFAULT_PARAMS);
  assert.equal(ozm.empTotalIns, 206.58); // 31.3% of 660 EUR
});
