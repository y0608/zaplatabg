import {
  DEFAULT_PARAMS, PERIOD_PRESETS, calcCivilFromGross, calcEmploymentFromGross,
  calcEmploymentFromNet, calcSolFromIncome, toBgn, toEur,
} from "./calc.js";

const $ = (id) => document.getElementById(id);

const fmt = (n, suffix) => `${n.toLocaleString("bg-BG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${suffix}`;
const fmtPct = (ratio) => `${(ratio * 100).toLocaleString("bg-BG", { maximumFractionDigits: 1 })}%`;

let contract = "employment";
let params = { ...DEFAULT_PARAMS };

function applyPeriodPreset(key) {
  const preset = PERIOD_PRESETS[key] ?? PERIOD_PRESETS["2026-h2"];
  params.minSolInsEur = preset.minSolInsEur;
  params.maxInsIncomeEur = preset.maxInsIncomeEur;
  syncParamInputs();
}

function syncParamInputs() {
  $("p-min-sol").value = params.minSolInsEur;
  $("p-max-ins").value = params.maxInsIncomeEur;
  $("p-tax-rate").value = Number((params.taxRate * 100).toFixed(2));
  $("p-tzpb").value = Number((params.erTzpb * 100).toFixed(2));
}

function readParams() {
  params = {
    ...DEFAULT_PARAMS,
    minSolInsEur: Math.max(0, Number($("p-min-sol").value) || 0),
    maxInsIncomeEur: Math.max(0, Number($("p-max-ins").value) || 0),
    taxRate: Math.max(0, Math.min(0.5, (Number($("p-tax-rate").value) || 0) / 100)),
    erTzpb: Math.max(0, Math.min(0.05, (Number($("p-tzpb").value) || 0) / 100)),
  };
}

function row(label, eur, cls = "") {
  const tr = document.createElement("tr");
  if (cls) tr.className = cls;
  const tdLabel = document.createElement("td");
  tdLabel.textContent = label;
  if (cls === "section") {
    tdLabel.colSpan = 3;
    tr.append(tdLabel);
    return tr;
  }
  const tdEur = document.createElement("td");
  tdEur.className = "num";
  tdEur.textContent = fmt(eur, "€");
  const tdBgn = document.createElement("td");
  tdBgn.className = "num";
  tdBgn.textContent = fmt(toBgn(eur), "лв.");
  tr.append(tdLabel, tdEur, tdBgn);
  return tr;
}

function render() {
  const raw = Math.max(0, Number($("amount").value) || 0);
  const currency = $("currency").value;
  const inputEur = currency === "BGN" ? toEur(raw) : raw;
  const direction = $("direction").value;
  const bornAfter1959 = $("born-after-1959").checked;
  const expenseRate = Number($("expense-rate").value);
  const includeOzm = $("include-ozm").checked;
  const equalize = $("sol-equalize").checked;

  const isEmp = contract === "employment";
  const isCivil = contract === "civil";
  const isSol = contract === "sol";

  $("direction-wrap").hidden = !isEmp;
  $("expense-wrap").hidden = isEmp;
  $("ozm-wrap").hidden = !isSol;
  $("equalize-wrap").hidden = !isSol;
  $("amount-label").textContent = isSol ? "Месечен приход" : "Въведена сума";

  const res = isSol
    ? calcSolFromIncome(inputEur, { bornAfter1959, expenseRate, includeOzm, equalize }, params)
    : isCivil
      ? calcCivilFromGross(inputEur, { bornAfter1959, expenseRate }, params)
      : direction === "net"
        ? calcEmploymentFromNet(inputEur, { bornAfter1959 }, params)
        : calcEmploymentFromGross(inputEur, { bornAfter1959 }, params);

  $("label-net").textContent = isSol ? "Чисто за вас (след осигуровки и ДОД)" : "Чиста заплата (нето)";
  $("label-gross").textContent = isSol ? "Месечен приход (преди данъци)" : "Брутна заплата";
  $("label-cost").textContent = isSol ? "Общо за държавата (осиг. + ДОД)" : "Общ разход за работодателя";
  $("bar-title").textContent = isSol ? "Къде отива всяко евро от вашия приход?" : "Къде отива всяко евро от общия разход?";
  $("leg-emp-label").textContent = isSol ? `Осигуровки СОЛ (${fmtPct(res.totalRate)})` : "Осигуровки (служител)";
  $("leg-er-row").hidden = isSol;

  $("m-net-eur").textContent = fmt(res.net, "€");
  $("m-net-bgn").textContent = fmt(toBgn(res.net), "лв.");
  $("m-gross-eur").textContent = fmt(res.gross, "€");
  $("m-gross-bgn").textContent = fmt(toBgn(res.gross), "лв.");
  const thirdMetric = isSol ? res.totalState : res.employerCost;
  $("m-cost-eur").textContent = fmt(thirdMetric, "€");
  $("m-cost-bgn").textContent = fmt(toBgn(thirdMetric), "лв.");

  const total = res.employerCost || 1;
  $("bar-net").style.width = `${(res.net / total) * 100}%`;
  $("bar-emp").style.width = `${(res.empTotalIns / total) * 100}%`;
  $("bar-tax").style.width = `${(res.incomeTax / total) * 100}%`;
  $("bar-er").style.width = `${(res.erTotalIns / total) * 100}%`;

  $("leg-net").textContent = fmtPct(res.net / total);
  $("leg-emp").textContent = fmtPct(res.empTotalIns / total);
  $("leg-tax").textContent = fmtPct(res.incomeTax / total);
  $("leg-er").textContent = fmtPct(res.erTotalIns / total);

  const solHint = $("sol-hint");
  if (isSol) {
    solHint.hidden = false;
    const modeNote = equalize
      ? `Изравнен осигурителен доход: ${fmt(res.insBase, "€")} (между ${fmt(params.minSolInsEur, "€")} и ${fmt(params.maxInsIncomeEur, "€")}).`
      : `Авансови вноски върху минималния праг ${fmt(res.insBase, "€")}. ` +
        (res.needsEqualization ? `При годишно изравняване ще дължите разликата до ${fmt(res.equalizedBase, "€")}.` : "Не се очаква доплащане при годишното изравняване.");
    solHint.textContent = `${modeNote} Вноските и Декларация обр. 1 се подават до 25-то число на следващия месец.`;
  } else {
    solHint.hidden = true;
  }

  const capNote = $("cap-note");
  if (res.capped) {
    capNote.hidden = false;
    capNote.textContent = `Приложен е максимален осигурителен доход от ${fmt(params.maxInsIncomeEur, "€")} (${fmt(toBgn(params.maxInsIncomeEur), "лв.")}). Над тази сума се дължи само ДОД.`;
  } else {
    capNote.hidden = true;
  }

  const rows = isSol
    ? [
        row("Месечен приход", res.gross, "total"),
        row(`Нормативно признати разходи (${Math.round(res.expenseRate * 100)}%)`, res.recognizedExpenses),
        row("Доход след НПР", res.afterExpenses),
        row("Осигурителен доход", res.insBase),
        row("Осигуровки за СОЛ (изцяло за ваша сметка)", 0, "section"),
        row(`Фонд „Пенсии“ (${bornAfter1959 ? "14,8%" : "19,8%"})`, res.solPension),
        ...(bornAfter1959 ? [row("ДЗПО — УПФ (5,0%)", res.solDzpo)] : []),
        ...(includeOzm ? [row("Фонд ОЗМ — болнични и майчинство (3,5%)", res.solOzm)] : []),
        row("Здравно осигуряване (8,0%)", res.solZo),
        row(`Общо осигуровки СОЛ (${fmtPct(res.totalRate)})`, res.empTotalIns, "total"),
        row("Данъчна основа", res.taxBase),
        row(`Данък общ доход (${fmtPct(params.taxRate)})`, res.incomeTax, "total"),
        row("Чисто за вас", res.net, "total"),
      ]
    : [
        row("Брутна сума", res.gross, "total"),
        ...(isCivil ? [row(`Нормативно признати разходи (${Math.round(res.expenseRate * 100)}%)`, res.recognizedExpenses)] : []),
        row("Осигурителен доход", res.insBase),
        row("Удръжки от служителя", 0, "section"),
        row(isCivil ? "Фонд „Пенсии“" : "ДОО (Пенсии, ОЗМ, Безработица)", res.empDoo),
        ...(bornAfter1959 ? [row("ДЗПО (УПФ)", res.empDzpo)] : []),
        row("Здравно осигуряване (ЗО)", res.empZo),
        row("Общо осигуровки (служител)", res.empTotalIns, "total"),
        row("Данъчна основа", res.taxBase),
        row(`Данък общ доход (${fmtPct(params.taxRate)})`, res.incomeTax, "total"),
        row("Чиста сума (нето)", res.net, "total"),
        row("Осигуровки за сметка на работодателя", 0, "section"),
        row(isCivil ? "Фонд „Пенсии“" : "ДОО", res.erDoo),
        ...(bornAfter1959 ? [row("ДЗПО (УПФ)", res.erDzpo)] : []),
        row("Здравно осигуряване (ЗО)", res.erZo),
        ...(!isCivil ? [row(`ТЗПБ (${fmtPct(params.erTzpb)})`, res.erTzpb)] : []),
        row("Общо осигуровки (работодател)", res.erTotalIns, "total"),
        row("Общ разход за работодателя", res.employerCost, "total"),
      ];

  $("breakdown-body").replaceChildren(...rows);
}

for (const tab of document.querySelectorAll("[data-contract]")) {
  tab.addEventListener("click", () => {
    contract = tab.dataset.contract;
    for (const t of document.querySelectorAll("[data-contract]")) t.setAttribute("aria-selected", String(t === tab));
    render();
  });
}

$("period").addEventListener("change", () => {
  applyPeriodPreset($("period").value);
  render();
});

for (const id of ["amount", "direction", "currency", "born-after-1959", "include-ozm", "sol-equalize", "expense-rate"]) {
  $(id).addEventListener("input", render);
  $(id).addEventListener("change", render);
}

for (const id of ["p-min-sol", "p-max-ins", "p-tax-rate", "p-tzpb"]) {
  $(id).addEventListener("input", () => {
    readParams();
    render();
  });
}

$("btn-reset-params").addEventListener("click", () => {
  params = { ...DEFAULT_PARAMS };
  applyPeriodPreset($("period").value);
  render();
});

syncParamInputs();
render();
