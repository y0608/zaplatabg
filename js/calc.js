// Bulgarian salary and self-employed (СОЛ) calculator with dual EUR/BGN display.
// Pure module, no DOM dependencies. Rates follow the 2026 Bulgarian Social Insurance Code (КСО)
// and Law on the Budget of State Social Insurance (ЗБДОО) for 2026.

export const EUR_TO_BGN = 1.95583;

// Official thresholds in EUR: ZBDOO 2027 (SG 115/22.12.2026) and 2026 periods.
export const PERIOD_PRESETS = {
  "2027": {
    label: "2027 (от 01.01.2027)",
    minWageEur: 660.0,
    minSolInsEur: 660.0,
    maxInsIncomeEur: 2400.0,
  },
  "2026-h2": {
    label: "01.08 – 31.12.2026",
    minWageEur: 620.2,
    minSolInsEur: 620.2,
    maxInsIncomeEur: 2300.0,
  },
  "2026-h1": {
    label: "01.01 – 31.07.2026",
    minWageEur: 620.2,
    minSolInsEur: 550.66,
    maxInsIncomeEur: 2111.64,
  },
};

export const DEFAULT_PARAMS = {
  minSolInsEur: PERIOD_PRESETS["2027"].minSolInsEur,
  maxInsIncomeEur: PERIOD_PRESETS["2027"].maxInsIncomeEur,
  // Employee contributions (III category)
  empDooWithDzpo: 0.0838,   // 8.38% (Пенсии 6.58% + ОЗМ 1.4% + Безработица 0.4%)
  empDooNoDzpo: 0.1058,     // 10.58% (Пенсии 8.78% + ОЗМ 1.4% + Безработица 0.4%)
  empDzpo: 0.022,           // 2.20% (УПФ)
  empZo: 0.032,             // 3.20% (Здравно)
  // Employer contributions (III category, standard minimum 0.4% ТЗПБ)
  erDooWithDzpo: 0.1112,    // 11.12% (Пенсии 8.22% + ОЗМ 2.1% + Безработица 0.6% + ...)
  erDooNoDzpo: 0.1392,      // 13.92%
  erDzpo: 0.028,            // 2.80%
  erZo: 0.048,              // 4.80%
  erTzpb: 0.004,            // 0.40% (minimum ТЗПБ)
  // Self-employed (СОЛ) contributions
  solPensionWithDzpo: 0.148, // 14.8% (родени след 31.12.1959 г.)
  solPensionNoDzpo: 0.198,   // 19.8% (родени преди 01.01.1960 г.)
  solDzpo: 0.05,             // 5.0% (УПФ)
  solOzm: 0.035,             // 3.5% (ОЗМ, по избор)
  solZo: 0.08,               // 8.0% (ЗО)
  // Personal income tax (ДОД)
  taxRate: 0.1,              // 10%
};

export const toBgn = (eur) => eur * EUR_TO_BGN;
export const toEur = (bgn) => bgn / EUR_TO_BGN;
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function calcEmploymentFromGross(grossEur, options = {}, params = DEFAULT_PARAMS) {
  const gross = Math.max(0, Number(grossEur) || 0);
  const bornAfter1959 = options.bornAfter1959 !== false;
  const maxCap = Math.max(0, Number(params.maxInsIncomeEur) || 0);
  const insBase = maxCap > 0 ? Math.min(gross, maxCap) : gross;

  const empDoo = insBase * (bornAfter1959 ? params.empDooWithDzpo : params.empDooNoDzpo);
  const empDzpo = bornAfter1959 ? insBase * params.empDzpo : 0;
  const empZo = insBase * params.empZo;
  const empTotalIns = empDoo + empDzpo + empZo;

  const taxBase = Math.max(0, gross - empTotalIns);
  const incomeTax = taxBase * params.taxRate;
  const net = gross - empTotalIns - incomeTax;

  const erDoo = insBase * (bornAfter1959 ? params.erDooWithDzpo : params.erDooNoDzpo);
  const erDzpo = bornAfter1959 ? insBase * params.erDzpo : 0;
  const erZo = insBase * params.erZo;
  const erTzpb = insBase * params.erTzpb;
  const erTotalIns = erDoo + erDzpo + erZo + erTzpb;
  const employerCost = gross + erTotalIns;
  const totalState = empTotalIns + incomeTax + erTotalIns;

  return {
    mode: "employment",
    gross: round2(gross),
    insBase: round2(insBase),
    capped: maxCap > 0 && gross > maxCap,
    empDoo: round2(empDoo),
    empDzpo: round2(empDzpo),
    empZo: round2(empZo),
    empTotalIns: round2(empTotalIns),
    taxBase: round2(taxBase),
    incomeTax: round2(incomeTax),
    net: round2(net),
    erDoo: round2(erDoo),
    erDzpo: round2(erDzpo),
    erZo: round2(erZo),
    erTzpb: round2(erTzpb),
    erTotalIns: round2(erTotalIns),
    employerCost: round2(employerCost),
    totalState: round2(totalState),
  };
}

// Binary search for gross salary that yields the requested net salary (accurate to 0.01 EUR).
export function calcEmploymentFromNet(targetNetEur, options = {}, params = DEFAULT_PARAMS) {
  const target = Math.max(0, Number(targetNetEur) || 0);
  if (target === 0) return calcEmploymentFromGross(0, options, params);

  let lo = target;
  let hi = target * 1.6 + 100;
  while (calcEmploymentFromGross(hi, options, params).net < target) hi *= 1.5;

  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const { net } = calcEmploymentFromGross(mid, options, params);
    if (net < target) lo = mid;
    else hi = mid;
  }
  return calcEmploymentFromGross(round2((lo + hi) / 2), options, params);
}

// Civil contract (граждански договор) with normative recognized expenses (25%, 40% or 60%).
export function calcCivilFromGross(grossEur, options = {}, params = DEFAULT_PARAMS) {
  const gross = Math.max(0, Number(grossEur) || 0);
  const expenseRate = Number(options.expenseRate ?? 0.25);
  const bornAfter1959 = options.bornAfter1959 !== false;
  const maxCap = Math.max(0, Number(params.maxInsIncomeEur) || 0);

  const recognizedExpenses = gross * expenseRate;
  const afterExpenses = Math.max(0, gross - recognizedExpenses);
  const insBase = maxCap > 0 ? Math.min(afterExpenses, maxCap) : afterExpenses;

  // Civil contracts do not include ОЗМ / Безработица / ТЗПБ (only Pension + ДЗПО + Health).
  const empPension = insBase * (bornAfter1959 ? 0.0658 : 0.0878);
  const empDzpo = bornAfter1959 ? insBase * params.empDzpo : 0;
  const empZo = insBase * params.empZo;
  const empTotalIns = empPension + empDzpo + empZo;

  const taxBase = Math.max(0, afterExpenses - empTotalIns);
  const incomeTax = taxBase * params.taxRate;
  const net = gross - empTotalIns - incomeTax;

  const erPension = insBase * (bornAfter1959 ? 0.0822 : 0.1102);
  const erDzpo = bornAfter1959 ? insBase * params.erDzpo : 0;
  const erZo = insBase * params.erZo;
  const erTotalIns = erPension + erDzpo + erZo;
  const employerCost = gross + erTotalIns;
  const totalState = empTotalIns + incomeTax + erTotalIns;

  return {
    mode: "civil",
    gross: round2(gross),
    expenseRate,
    recognizedExpenses: round2(recognizedExpenses),
    insBase: round2(insBase),
    capped: maxCap > 0 && afterExpenses > maxCap,
    empDoo: round2(empPension),
    empDzpo: round2(empDzpo),
    empZo: round2(empZo),
    empTotalIns: round2(empTotalIns),
    taxBase: round2(taxBase),
    incomeTax: round2(incomeTax),
    net: round2(net),
    erDoo: round2(erPension),
    erDzpo: round2(erDzpo),
    erZo: round2(erZo),
    erTzpb: 0,
    erTotalIns: round2(erTotalIns),
    employerCost: round2(employerCost),
    totalState: round2(totalState),
  };
}

// Self-employed (самоосигуряващо се лице — СОЛ).
// Rates: 27.8% without ОЗМ, 31.3% with ОЗМ (for both birth cohorts; 14.8%+5%=19.8% vs 19.8%).
export function calcSolFromIncome(grossEur, options = {}, params = DEFAULT_PARAMS) {
  const gross = Math.max(0, Number(grossEur) || 0);
  const expenseRate = Number(options.expenseRate ?? 0.25);
  const bornAfter1959 = options.bornAfter1959 !== false;
  const includeOzm = Boolean(options.includeOzm);
  const minIns = Math.max(0, Number(params.minSolInsEur) || 0);
  const maxCap = Math.max(minIns, Number(params.maxInsIncomeEur) || 0);

  const recognizedExpenses = gross * expenseRate;
  const afterExpenses = Math.max(0, gross - recognizedExpenses);

  // If no explicit advance base is passed, use the annual-equalized base: clamped between min and max.
  const requestedBase = options.equalize ? afterExpenses : (Number(options.insBaseEur) || minIns);
  const insBase = Math.min(maxCap, Math.max(minIns, requestedBase));
  const equalizedBase = Math.min(maxCap, Math.max(minIns, afterExpenses));

  const solPension = insBase * (bornAfter1959 ? params.solPensionWithDzpo : params.solPensionNoDzpo);
  const solDzpo = bornAfter1959 ? insBase * params.solDzpo : 0;
  const solOzm = includeOzm ? insBase * params.solOzm : 0;
  const solZo = insBase * params.solZo;
  const empTotalIns = solPension + solDzpo + solOzm + solZo;

  const taxBase = Math.max(0, afterExpenses - empTotalIns);
  const incomeTax = taxBase * params.taxRate;
  const net = gross - empTotalIns - incomeTax;

  return {
    mode: "sol",
    gross: round2(gross),
    expenseRate,
    recognizedExpenses: round2(recognizedExpenses),
    afterExpenses: round2(afterExpenses),
    insBase: round2(insBase),
    equalizedBase: round2(equalizedBase),
    needsEqualization: !options.equalize && equalizedBase > insBase + 0.01,
    capped: maxCap > 0 && afterExpenses > maxCap,
    includeOzm,
    solPension: round2(solPension),
    solDzpo: round2(solDzpo),
    solOzm: round2(solOzm),
    solZo: round2(solZo),
    empDoo: round2(solPension + solOzm),
    empDzpo: round2(solDzpo),
    empZo: round2(solZo),
    empTotalIns: round2(empTotalIns),
    taxBase: round2(taxBase),
    incomeTax: round2(incomeTax),
    net: round2(net),
    erDoo: 0,
    erDzpo: 0,
    erZo: 0,
    erTzpb: 0,
    erTotalIns: 0,
    employerCost: round2(gross),
    totalState: round2(empTotalIns + incomeTax),
    totalRate: (bornAfter1959 ? params.solPensionWithDzpo + params.solDzpo : params.solPensionNoDzpo) + params.solZo + (includeOzm ? params.solOzm : 0),
  };
}
