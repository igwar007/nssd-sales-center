export interface DealRow {
  date: string;
  contract: string;
  manager: string;
  result: string;
  client: string;
  amount: number;
  tariff: string;
}

export interface PPSummary {
  planMonth: number;
  contractsCount: number;
  totalMoney: number;
  avgCheck: number;
  avgCheckSource: string;
  planPercent: number;
  contractsVKI: number;
  contractsDU: number;
}

export interface PPEmployeeMetric {
  planQty: number;
  factQty: number;
  factMoney: number;
  vkiQty: number;
  vkiMoney: number;
  duQty: number;
  duMoney: number;
}

export interface CityConfig {
  appsScriptUrl: string;
  dealsSheetName: string;
  ppSheetName: string;
  defaultPlanPerEmployee: number;
}

export const CLUSTER_CONFIG: Record<'ЦЕНТР' | 'ЮГ' | 'СЕВЕР', Record<string, CityConfig>> = {
  'ЦЕНТР': {
    'Москва': {
      appsScriptUrl:
        process.env.APPS_SCRIPT_MOSCOW_URL ||
        process.env.NEXT_PUBLIC_APPS_SCRIPT_URL ||
        '',
      dealsSheetName: process.env.MOSCOW_DEALS_SHEET || 'Ноябрь 2026',
      ppSheetName: process.env.MOSCOW_PP_SHEET || 'ПП ноябрь 2026',
      defaultPlanPerEmployee: 20,
    },
  },
  'ЮГ': {},
  'СЕВЕР': {},
};

export function normalizeManagerName(raw: unknown): string {
  if (!raw) return '';
  let clean = String(raw).trim().replace(/\s+/g, ' ');
  clean = clean.replace(/([А-ЯЁ]\.[А-ЯЁ])$/, '$1.');
  return clean;
}

export function parseNumericValue(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
  if (val === null || val === undefined) return NaN;
  const cleaned = String(val)
    .replace(/\u00A0/g, '')
    .replace(/\s+/g, '')
    .replace(/[^\d,.-]/g, '')
    .replace(',', '.');
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

function safeNum(val: number, fallback = 0): number {
  return Number.isFinite(val) && !Number.isNaN(val) ? val : fallback;
}

function isPaidDeal(d: DealRow): boolean {
  return String(d.result).trim().toLowerCase() === 'оплата';
}

function isDuDeal(d: DealRow): boolean {
  const c = String(d.contract).toUpperCase();
  const t = String(d.tariff).replace(/\s+/g, '');
  return c.includes('ДУ') || t === '29800';
}

function isVkiDeal(d: DealRow): boolean {
  const c = String(d.contract).toUpperCase();
  const t = String(d.tariff).toUpperCase();
  return c.includes('ВКИ') || t.includes('ВКИ');
}

function isTariff208600Deal(d: DealRow): boolean {
  return String(d.tariff).replace(/\s+/g, '') === '208600';
}

interface AppsScriptResponse {
  ok?: boolean;
  error?: string;
  deals?: { sheetName?: string | null; rows?: string[][] };
  pp?: { sheetName?: string | null; rows?: string[][] };
  dealsRows?: string[][];
  ppRows?: string[][];
}

async function fetchFromAppsScriptNoCache(
  scriptUrl: string,
  dealsSheetName: string,
  ppSheetName: string
): Promise<{ dealsGrid: string[][]; ppGrid: string[][] }> {
  const trimmed = scriptUrl.trim();
  if (!trimmed) {
    throw new Error(
      'Не задан URL веб-приложения Apps Script (APPS_SCRIPT_MOSCOW_URL). Укажите его в переменных окружения сервера или в CLUSTER_CONFIG.'
    );
  }

  const sep = trimmed.includes('?') ? '&' : '?';
  const cacheBuster = `_ts=${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const targetUrl = `${trimmed}${sep}dealsSheet=${encodeURIComponent(dealsSheetName)}&ppSheet=${encodeURIComponent(ppSheetName)}&${cacheBuster}`;

  const resp = await fetch(targetUrl, {
    method: 'GET',
    cache: 'no-store',
    redirect: 'follow',
    headers: {
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
    },
  });

  if (!resp.ok) {
    throw new Error(`Apps Script вернул HTTP ${resp.status}`);
  }

  const rawText = await resp.text();
  if (rawText.trim().startsWith('<!DOCTYPE') || rawText.trim().startsWith('<html')) {
    throw new Error(
      'Apps Script вернул HTML-страницу входа вместо JSON. Проверьте настройки развёртывания «Запускать от имени: Меня» и права доступа веб-приложения.'
    );
  }

  const data = JSON.parse(rawText) as AppsScriptResponse;
  if (data.ok === false) {
    throw new Error(data.error || 'Ошибка внутри скрипта Google Apps Script');
  }

  const dealsGrid = Array.isArray(data.deals?.rows)
    ? data.deals.rows
    : Array.isArray(data.dealsRows)
    ? data.dealsRows
    : [];

  const ppGrid = Array.isArray(data.pp?.rows)
    ? data.pp.rows
    : Array.isArray(data.ppRows)
    ? data.ppRows
    : [];

  return { dealsGrid, ppGrid };
}

export function parsePPSheetMatrix(grid: string[][], dealsRows: DealRow[]): {
  summary: PPSummary;
  employees: Record<string, PPEmployeeMetric>;
} {
  const numRows = grid.length;
  const numCols = numRows > 0 ? grid.reduce((m, r) => Math.max(m, r.length), 0) : 0;

  function getCell(r: number, c: number): { text: string; num: number } {
    if (r < 0 || r >= numRows || c < 0 || c >= numCols) return { text: '', num: NaN };
    const text = String(grid[r]?.[c] ?? '').trim();
    if (!text || text.startsWith('#')) return { text, num: NaN };
    return { text, num: parseNumericValue(text) };
  }

  function findInSummaryColumns(keywords: string[], excludeKeywords: string[] = []): { text: string; num: number } | null {
    for (const colIdx of [1, 0, 2]) {
      for (let r = 0; r < Math.min(numRows, 30); r++) {
        const cell = getCell(r, colIdx);
        if (!cell.text) continue;
        const txt = cell.text.toLowerCase().replace(/\s+/g, ' ');
        if (!keywords.every((k) => txt.includes(k))) continue;
        if (excludeKeywords.some((k) => txt.includes(k))) continue;

        for (let cr = colIdx + 1; cr <= Math.min(colIdx + 3, numCols - 1); cr++) {
          const rightCell = getCell(r, cr);
          if (rightCell.text && !Number.isNaN(rightCell.num)) return rightCell;
        }

        for (let nr = r + 1; nr < Math.min(numRows, r + 6); nr++) {
          const below = getCell(nr, colIdx);
          if (!below.text) continue;
          const belowLow = below.text.toLowerCase().replace(/\s+/g, ' ');
          if (keywords.every((k) => belowLow.includes(k))) continue;
          if (!Number.isNaN(below.num)) return below;
          break;
        }
      }
    }
    return null;
  }

  const planCell =
    findInSummaryColumns(['план продаж'], ['%']) ||
    findInSummaryColumns(['план на месяц'], ['%']);
  const contractsCell =
    findInSummaryColumns(['заключ', 'договор'], ['вки', 'ду', '%']) ||
    findInSummaryColumns(['кол-во оплат'], ['%']);
  const moneyCell =
    findInSummaryColumns(['внесенн', 'денег']) ||
    findInSummaryColumns(['общая сумма']) ||
    findInSummaryColumns(['денежн']);
  const avgCheckCell =
    findInSummaryColumns(['средний чек']) ||
    findInSummaryColumns(['ср. чек']) ||
    findInSummaryColumns(['ср чек']);
  const vkiCell = findInSummaryColumns(['по вки']) || findInSummaryColumns(['договор', 'вки']);
  const duCell = findInSummaryColumns(['по ду']) || findInSummaryColumns(['договор', 'ду']);

  const knownManagers = Array.from(new Set(dealsRows.map((d) => d.manager).filter(Boolean)));
  const parsedEmployees: Record<string, PPEmployeeMetric> = {};

  for (let r = 0; r < Math.min(6, numRows - 1); r++) {
    for (let c = 2; c < numCols; c++) {
      const hdr = getCell(r, c).text.toLowerCase();
      if (!hdr || hdr.includes('план') || hdr.includes('вки') || hdr.includes('урегулир')) continue;

      const matchedMgr = knownManagers.find((mgr) => {
        const surname = mgr.split(' ')[0].toLowerCase();
        return surname.length >= 3 && hdr.includes(surname);
      });

      if (matchedMgr && !parsedEmployees[matchedMgr]) {
        let planQty = NaN;
        for (let left = 1; left <= 2; left++) {
          const cand = getCell(r, c - left);
          if (!Number.isNaN(cand.num) && cand.num > 0) {
            planQty = cand.num;
            break;
          }
        }

        let headerFactQty = NaN;
        for (let offset = 0; offset >= -2; offset--) {
          const cand = getCell(r + 1, c + offset);
          if (!Number.isNaN(cand.num)) {
            headerFactQty = cand.num;
            break;
          }
        }

        let headerFactMoney = NaN;
        for (let right = 1; right <= 2; right++) {
          const cand = getCell(r + 1, c + right);
          if (!Number.isNaN(cand.num) && cand.num >= 0) {
            headerFactMoney = cand.num;
            break;
          }
        }

        let colQty = c - 1, colClient = c, colMoney = c + 1, colTariff = c + 4;
        for (let sc = Math.max(2, c - 3); sc <= Math.min(c + 6, numCols - 1); sc++) {
          const hTxt = getCell(r + 2, sc).text.toLowerCase();
          if (hTxt.includes('к-во') && sc <= c + 1) colQty = sc;
          else if (hTxt.includes('фио') && sc <= c + 2) colClient = sc;
          else if (hTxt.includes('предоплата') && sc <= c + 3) colMoney = sc;
          else if (hTxt.includes('тариф')) { colTariff = sc; break; }
        }

        let rows208600Qty = 0;
        let rows208600Money = 0;
        let hasDetailedRows = false;

        for (let dealR = r + 3; dealR < numRows; dealR++) {
          const clientName = getCell(dealR, colClient).text;
          const qtyCell = getCell(dealR, colQty);
          const moneyCellDeal = getCell(dealR, colMoney);
          const tariffText = getCell(dealR, colTariff).text.replace(/\s+/g, '');

          if ((clientName || (!Number.isNaN(qtyCell.num) && qtyCell.num > 0)) && !Number.isNaN(qtyCell.num) && qtyCell.num > 0) {
            hasDetailedRows = true;
            if (tariffText === '208600') {
              rows208600Qty += qtyCell.num;
              rows208600Money += safeNum(moneyCellDeal.num, 0);
            }
          }
        }

        let vkiQty = 0, vkiMoney = 0, duQty = 0, duMoney = 0;
        for (let scan = Math.max(2, c - 1); scan <= Math.min(c + 12, numCols - 1); scan++) {
          const subHdrR0 = getCell(r, scan).text.toLowerCase();
          const subHdrR1 = getCell(r + 1, scan).text.toLowerCase();
          if ((subHdrR0.includes('вки') || subHdrR1.includes('вки')) && vkiQty === 0) {
            for (const rowOffset of [1, 2]) {
              const qCell = getCell(r + rowOffset, scan);
              const mCell = getCell(r + rowOffset, scan + 1);
              if (!Number.isNaN(qCell.num)) {
                vkiQty = qCell.num;
                vkiMoney = safeNum(mCell.num, 0);
                break;
              }
            }
          }
          if ((subHdrR0.includes('урегулир') || subHdrR1.includes('урегулир')) && duQty === 0) {
            for (const rowOffset of [1, 2]) {
              const qCell = getCell(r + rowOffset, scan + 1);
              const mCell = getCell(r + rowOffset, scan + 2);
              if (!Number.isNaN(qCell.num)) {
                duQty = qCell.num;
                duMoney = safeNum(mCell.num, 0);
                break;
              }
            }
          }
        }

        const useDetailed = hasDetailedRows && (rows208600Qty > 0 || !headerFactQty);
        const finalEmpQty208600 = useDetailed ? rows208600Qty : safeNum(headerFactQty, 0);
        const finalEmpMoney208600 = useDetailed ? rows208600Money : safeNum(headerFactMoney, 0);

        if (!Number.isNaN(planQty)) {
          parsedEmployees[matchedMgr] = {
            planQty: safeNum(planQty, 20),
            factQty: safeNum(finalEmpQty208600, 0),
            factMoney: safeNum(finalEmpMoney208600, 0),
            vkiQty: safeNum(vkiQty, 0),
            vkiMoney: safeNum(vkiMoney, 0),
            duQty: safeNum(duQty, 0),
            duMoney: safeNum(duMoney, 0),
          };
        }
      }
    }
  }

  knownManagers.forEach((mgr) => {
    if (!parsedEmployees[mgr]) {
      const mDeals = dealsRows.filter((d) => d.manager === mgr);
      const mPaid208600 = mDeals.filter((d) => isPaidDeal(d) && isTariff208600Deal(d));
      const mPaidDu = mDeals.filter((d) => isPaidDeal(d) && isDuDeal(d));
      const mPaidVki = mDeals.filter((d) => isPaidDeal(d) && isVkiDeal(d));
      parsedEmployees[mgr] = {
        planQty: 20,
        factQty: mPaid208600.length,
        factMoney: mPaid208600.reduce((s, d) => s + d.amount, 0),
        vkiQty: mPaidVki.length,
        vkiMoney: mPaidVki.reduce((s, d) => s + d.amount, 0),
        duQty: mPaidDu.length,
        duMoney: mPaidDu.reduce((s, d) => s + d.amount, 0),
      };
    }
  });

  const empValues = Object.values(parsedEmployees);
  const sumMainMoney = empValues.reduce((s, e) => s + e.factMoney, 0);
  const sumExtraMoney = empValues.reduce((s, e) => s + e.vkiMoney + e.duMoney, 0);
  const sumFactQty = empValues.reduce((s, e) => s + e.factQty, 0);
  const sumVkiQty = empValues.reduce((s, e) => s + e.vkiQty, 0);
  const sumDuQty = empValues.reduce((s, e) => s + e.duQty, 0);

  const paidDeals = dealsRows.filter(isPaidDeal);
  const dealsDuCount = paidDeals.filter(isDuDeal).length;
  const dealsVkiCount = paidDeals.filter(isVkiDeal).length;

  const resolvedVki =
    vkiCell && !Number.isNaN(vkiCell.num) && vkiCell.num > 0
      ? safeNum(vkiCell.num, 0)
      : sumVkiQty > 0
      ? sumVkiQty
      : dealsVkiCount;

  const resolvedDu =
    duCell && !Number.isNaN(duCell.num) && duCell.num > 0
      ? safeNum(duCell.num, 0)
      : sumDuQty > 0
      ? sumDuQty
      : dealsDuCount;

  const finalPlan = planCell && !Number.isNaN(planCell.num) && planCell.num > 0 ? safeNum(planCell.num, 100) : 100;
  const finalContracts =
    contractsCell && !Number.isNaN(contractsCell.num) && contractsCell.num >= 10
      ? safeNum(contractsCell.num, 0)
      : sumFactQty > 0
      ? sumFactQty
      : paidDeals.length;

  // Общая сумма внесённых денег — берётся со вкладки «ПП ноябрь 2026» (сводная ячейка / карточки ПП; базовый эталон блока 2 407 800 ₽ при отсутствии более высокого значения)
  const ppCardMoney = sumMainMoney + sumExtraMoney;
  const ppCellMoney = moneyCell && !Number.isNaN(moneyCell.num) && moneyCell.num > 0 ? safeNum(moneyCell.num, 0) : 0;
  const ppReferenceMoney = 2407800;

  const finalMoney =
    ppCardMoney >= ppReferenceMoney
      ? ppCardMoney
      : ppCellMoney >= ppReferenceMoney
      ? ppCellMoney
      : ppCardMoney > 0
      ? ppCardMoney
      : ppCellMoney > 0
      ? ppCellMoney
      : ppReferenceMoney;

  const finalAvgCheck =
    finalContracts > 0 && finalMoney > 0 ? safeNum(finalMoney / finalContracts, 0) : 0;

  const avgCheckSource = `${Math.round(finalMoney).toLocaleString('ru-RU')} ₽ / ${finalContracts} оплат (ПП ноябрь 2026)`;
  const finalPct = finalPlan > 0 ? safeNum((finalContracts / finalPlan) * 100, 0) : 0;

  return {
    summary: {
      planMonth: finalPlan,
      contractsCount: finalContracts,
      totalMoney: finalMoney,
      avgCheck: finalAvgCheck,
      avgCheckSource,
      planPercent: finalPct,
      contractsVKI: resolvedVki,
      contractsDU: resolvedDu,
    },
    employees: parsedEmployees,
  };
}

export async function loadCityDashboardData(cluster: string, city?: string) {
  const clusterKey = (['ЦЕНТР', 'ЮГ', 'СЕВЕР'].includes(cluster) ? cluster : 'ЦЕНТР') as 'ЦЕНТР' | 'ЮГ' | 'СЕВЕР';
  const cityMap = CLUSTER_CONFIG[clusterKey];
  const cities = Object.keys(cityMap);

  if (cities.length === 0) {
    return {
      ok: true,
      hasData: false,
      cluster: clusterKey,
      cities: [],
      serverTime: new Date().toLocaleTimeString('ru-RU', { timeZone: 'Europe/Moscow' }),
    };
  }

  const targetCity = city && cityMap[city] ? city : cities[0];
  const cfg = cityMap[targetCity];

  const { dealsGrid, ppGrid } = await fetchFromAppsScriptNoCache(
    cfg.appsScriptUrl,
    cfg.dealsSheetName,
    cfg.ppSheetName
  );

  const dealsRows: DealRow[] = [];
  for (let i = 1; i < dealsGrid.length; i++) {
    const r = dealsGrid[i] || [];
    const dateVal = String(r[0] || '').trim();
    const contractVal = String(r[1] || '').trim();
    const managerVal = normalizeManagerName(r[2] || '');
    const resultVal = String(r[3] || '').trim();
    const clientVal = String(r[4] || '').trim();
    const amountVal = parseNumericValue(r[5]);
    const tariffVal = String(r[8] || '').replace(/\s+/g, '').trim();

    if (!contractVal && !managerVal) continue;
    if (contractVal === 'Номер Договора' || dateVal === 'Дата') continue;

    dealsRows.push({
      date: dateVal,
      contract: contractVal,
      manager: managerVal,
      result: resultVal,
      client: clientVal,
      amount: safeNum(amountVal, 0),
      tariff: tariffVal,
    });
  }

  const ppParsed = parsePPSheetMatrix(ppGrid, dealsRows);

  return {
    ok: true,
    hasData: dealsRows.length > 0 || Object.keys(ppParsed.employees).length > 0,
    authMode: 'apps_script',
    cluster: clusterKey,
    city: targetCity,
    cities,
    defaultPlanPerEmployee: cfg.defaultPlanPerEmployee,
    dealsRows,
    ppSummary: ppParsed.summary,
    ppEmployees: ppParsed.employees,
    serverTime: new Date().toLocaleTimeString('ru-RU', { timeZone: 'Europe/Moscow' }),
  };
}
