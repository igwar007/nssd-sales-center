'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { DealRow, PPEmployeeMetric, PPSummary } from '@/lib/sheetsParser';

const LOGO_URI = "data:image/png;base64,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";

const CLUSTERS = ['ЦЕНТР', 'ЮГ', 'СЕВЕР'] as const;
type ClusterName = (typeof CLUSTERS)[number];

interface ApiPayload {
  ok: boolean;
  hasData?: boolean;
  cluster?: ClusterName;
  city?: string;
  cities?: string[];
  defaultPlanPerEmployee?: number;
  dealsRows?: DealRow[];
  ppSummary?: PPSummary;
  ppEmployees?: Record<string, PPEmployeeMetric>;
  serverTime?: string;
  error?: string;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        setHeaderColor?: (color: string) => void;
        initDataUnsafe?: {
          user?: {
            first_name?: string;
          };
        };
      };
    };
  }
}

function formatRub(num: number | null | undefined): string {
  if (num === null || num === undefined || !Number.isFinite(num)) return '0 ₽';
  return `${Math.round(num).toLocaleString('ru-RU')} ₽`;
}

function formatPaymentsCount(num: number): string {
  const n = Math.round(num || 0);
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} оплата`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} оплаты`;
  return `${n} оплат`;
}

function isActualMonthContract(contractNumber: string, monthCode: string): boolean {
  const c = String(contractNumber || '').trim();
  if (!c) return false;
  return new RegExp(`(?:^|[^0-9])${monthCode}[/\\-]`).test(c);
}

function isTariff208600(tariff: string): boolean {
  return String(tariff).replace(/\s+/g, '') === '208600';
}

function isPaid(result: string): boolean {
  return String(result).trim().toLowerCase() === 'оплата';
}

function isDU(row: DealRow): boolean {
  const c = String(row.contract).toUpperCase();
  const t = String(row.tariff).replace(/\s+/g, '');
  return c.includes('ДУ') || t === '29800';
}

function isVKI(row: DealRow): boolean {
  const c = String(row.contract).toUpperCase();
  const t = String(row.tariff).toUpperCase();
  return c.includes('ВКИ') || t.includes('ВКИ');
}

function isPassportContract(row: DealRow, monthCode: string): boolean {
  return isActualMonthContract(row.contract, monthCode) && (isTariff208600(row.tariff) || isVKI(row));
}

export default function SalesCenterDashboard() {
  const [currentCluster, setCurrentCluster] = useState<ClusterName>('ЦЕНТР');
  const [cities, setCities] = useState<string[]>(['Москва']);
  const [currentCity, setCurrentCity] = useState<string>('Москва');
  const [selectedEmployee, setSelectedEmployee] = useState<string>('ALL');
  const [monthCode, setMonthCode] = useState<string>('11');

  const [dealsRows, setDealsRows] = useState<DealRow[]>([]);
  const [ppEmployees, setPpEmployees] = useState<Record<string, PPEmployeeMetric>>({});
  const [ppSummary, setPpSummary] = useState<PPSummary>({
    planMonth: 100,
    contractsCount: 0,
    totalMoney: 0,
    avgCheck: 0,
    avgCheckSource: 'Вкладка «ПП ноябрь 2026»',
    planPercent: 0,
    contractsVKI: 0,
    contractsDU: 0,
  });

  const [employeePlans, setEmployeePlans] = useState<Record<string, number>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      return JSON.parse(localStorage.getItem('nssd_op_plans_qty_moscow') || '{}');
    } catch {
      return {};
    }
  });

  const [syncStatus, setSyncStatus] = useState<'loading' | 'live' | 'offline'>('loading');
  const [statusLabel, setStatusLabel] = useState<string>('Синхронизация с сервером...');
  const [lastUpdated, setLastUpdated] = useState<string>('Ожидание...');
  const [clockStr, setClockStr] = useState<string>('00:00:00');
  const [tgUserName, setTgUserName] = useState<string>('Руководитель ОП');
  const [isPlanModalOpen, setIsPlanModalOpen] = useState<boolean>(false);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (tg) {
      tg.ready();
      tg.expand();
      if (tg.setHeaderColor) {
        try { tg.setHeaderColor('#0B192C'); } catch {}
      }
      if (tg.initDataUnsafe?.user?.first_name) {
        setTgUserName(tg.initDataUnsafe.user.first_name);
      }
    }
  }, []);

  useEffect(() => {
    const tick = () => setClockStr(new Date().toLocaleTimeString('ru-RU'));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const syncFromServer = useCallback(async (silent = false) => {
    if (!silent) {
      setSyncStatus('loading');
      setStatusLabel('Обновление с таблицы...');
    }

    try {
      const bust = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch(
        `/api/dashboard?cluster=${encodeURIComponent(currentCluster)}&city=${encodeURIComponent(currentCity)}&_r=${bust}`,
        {
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache',
          },
        }
      );
      const data: ApiPayload = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      if (Array.isArray(data.cities)) {
        setCities(data.cities);
        if (data.cities.length > 0 && !data.cities.includes(currentCity)) {
          setCurrentCity(data.cities[0]);
        }
      }

      if (data.hasData) {
        setDealsRows([...(data.dealsRows || [])]);
        setPpEmployees({ ...(data.ppEmployees || {}) });
        if (data.ppSummary) {
          setPpSummary({ ...data.ppSummary });
        }
      } else {
        setDealsRows([]);
        setPpEmployees({});
      }

      setSyncStatus('live');
      setStatusLabel('LIVE • Данные с листа ПП (15 сек)');
      setLastUpdated(`Обновлено: ${data.serverTime || new Date().toLocaleTimeString('ru-RU')}`);
    } catch (err: unknown) {
      setSyncStatus('offline');
      setStatusLabel(`Ошибка: ${err instanceof Error ? err.message : 'нет связи'}`);
    }
  }, [currentCluster, currentCity]);

  useEffect(() => {
    syncFromServer(false);
    const intervalId = setInterval(() => syncFromServer(true), 15000);
    const onVis = () => {
      if (!document.hidden) syncFromServer(true);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [syncFromServer]);

  const getPlanForManager = (mgr: string) => {
    if (employeePlans[mgr] !== undefined) return Number(employeePlans[mgr]);
    if (ppEmployees[mgr]?.planQty !== undefined) return Number(ppEmployees[mgr].planQty);
    return 20;
  };

  const handlePlanChange = (mgr: string, val: string) => {
    const num = Math.max(0, Math.round(Number(val) || 0));
    const next = { ...employeePlans, [mgr]: num };
    setEmployeePlans(next);
    try {
      localStorage.setItem('nssd_op_plans_qty_moscow', JSON.stringify(next));
    } catch {}
  };

  const managersSet = new Set<string>();
  dealsRows.forEach((r) => { if (r.manager) managersSet.add(r.manager); });
  Object.keys(ppEmployees).forEach((m) => { if (m) managersSet.add(m); });
  const allManagers = Array.from(managersSet).sort((a, b) => a.localeCompare(b, 'ru'));

  const activeRows = selectedEmployee === 'ALL'
    ? dealsRows
    : dealsRows.filter((r) => r.manager === selectedEmployee);

  const passportsCount = activeRows.filter(
    (r) => isPassportContract(r, monthCode)
  ).length;

  const paid208600Deals = activeRows.filter((r) => isPaid(r.result) && isTariff208600(r.tariff));
  const allPaidDeals = activeRows.filter((r) => isPaid(r.result));
  const money208600Deals = paid208600Deals.reduce((s, r) => s + r.amount, 0);
  const fallbackTotalMoney = allPaidDeals.reduce((s, r) => s + r.amount, 0);
  const fallbackVKI = allPaidDeals.filter((r) => isVKI(r)).length;
  const fallbackDU = allPaidDeals.filter((r) => isDU(r)).length;

  let planMonthQty = 0;
  let actualPaymentsCount = 0;
  let totalMoney = 0;
  let avgCheck = 0;
  let avgCheckHint = 'Показатель из листа ПП';
  let planExecPct = 0;
  let contractsVKI = 0;
  let contractsDU = 0;
  let payments208600Count = 0;

  if (selectedEmployee === 'ALL') {
    planMonthQty = ppSummary.planMonth;
    actualPaymentsCount = ppSummary.contractsCount;
    totalMoney = ppSummary.totalMoney;
    avgCheck = ppSummary.avgCheck > 0
      ? ppSummary.avgCheck
      : (actualPaymentsCount > 0 ? totalMoney / actualPaymentsCount : 0);
    avgCheckHint = ppSummary.avgCheckSource || 'Показатель из листа ПП';
    planExecPct = planMonthQty > 0 ? (actualPaymentsCount / planMonthQty) * 100 : 0;
    contractsVKI = ppSummary.contractsVKI;
    contractsDU = ppSummary.contractsDU;

    const sumEmp208600 = allManagers.reduce((acc, m) => acc + (ppEmployees[m]?.factQty || 0), 0);
    payments208600Count = sumEmp208600 >= 10 ? sumEmp208600 : (paid208600Deals.length > 0 ? paid208600Deals.length : sumEmp208600);
  } else {
    const emp = ppEmployees[selectedEmployee];
    planMonthQty = getPlanForManager(selectedEmployee);
    payments208600Count = emp?.factQty !== undefined ? emp.factQty : paid208600Deals.length;
    actualPaymentsCount = payments208600Count;
    const empMoney = emp?.factMoney !== undefined ? emp.factMoney : money208600Deals;
    totalMoney = empMoney;
    avgCheck = payments208600Count > 0 ? empMoney / payments208600Count : 0;
    avgCheckHint = `${formatRub(empMoney)} / ${payments208600Count} оплат (тариф 208600)`;
    planExecPct = planMonthQty > 0 ? (payments208600Count / planMonthQty) * 100 : 0;
    contractsVKI = emp?.vkiQty !== undefined ? emp.vkiQty : fallbackVKI;
    contractsDU = emp?.duQty !== undefined ? emp.duQty : fallbackDU;
  }

  const conversionPct = passportsCount > 0 ? (payments208600Count / passportsCount) * 100 : 0;

  return (
    <>
      <header className="app-header">
        <div className="brand-block">
          <div className="nssd-emblem">
            <div className="nssd-logo-badge">
              <img className="nssd-logo-img" src={LOGO_URI} alt="НССД — Национальная служба списания долгов" />
            </div>
          </div>
          <div className="platform-title-group">
            <h1 className="platform-title">РАБОЧИЙ ЦЕНТР ОТДЕЛОВ ПРОДАЖ</h1>
            <div className="platform-subtitle">
              <span>ЦЕНТР</span>
              <span className="region-dot" />
              <span>ЮГ</span>
              <span className="region-dot" />
              <span>СЕВЕР</span>
            </div>
          </div>
        </div>

        <div className="header-controls">
          <div
            className={`sync-badge ${syncStatus === 'loading' ? 'loading' : syncStatus === 'offline' ? 'offline' : ''}`}
            onClick={() => syncFromServer(false)}
            title="Нажмите для обновления данных с сервера"
          >
            <span className="pulse-dot" />
            <span>{statusLabel}</span>
          </div>
          <div className="clock-pill">{clockStr}</div>
          <div className="user-pill">
            <div className="user-avatar">{tgUserName.slice(0, 2).toUpperCase()}</div>
            <span>{tgUserName}</span>
          </div>
        </div>
      </header>

      <div className="cluster-nav-bar">
        <div className="cluster-tabs" role="tablist">
          {CLUSTERS.map((cl) => (
            <button
              key={cl}
              className={`cluster-tab-btn ${currentCluster === cl ? 'active' : ''}`}
              onClick={() => {
                setCurrentCluster(cl);
                setSelectedEmployee('ALL');
              }}
            >
              {cl}
            </button>
          ))}
        </div>

        <a
          className="sheet-link-pill"
          href="https://docs.google.com/spreadsheets/d/1_31tRSHAQpqx3KBZctRwf_P0uyi8ufhUXL37kniOQoQ/edit?gid=1819301656#gid=1819301656"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>Источник: ДЛЯ РАБОЧЕГО ЦЕНТРА МОСКВА</span>
        </a>
      </div>

      <nav className="subtabs-bar" aria-label="Разделы контура">
        <div className="subtabs-list">
          <button className="subtab-btn active">
            <span>Договоры, оплаты, конверсия</span>
          </button>
        </div>
        <div className="add-tab-hint">Слот для следующих вкладок контура готов</div>
      </nav>

      <main className="main-workspace">
        {cities.length === 0 ? (
          <div className="empty-cluster-card">
            <span className="metric-tag">Контур {currentCluster}</span>
            <h2 className="empty-cluster-title">Вкладка «Договоры, оплаты, конверсия» готова к подключению городов</h2>
            <p className="empty-cluster-desc">
              Для направления <strong>{currentCluster}</strong> города подключаются в конфигурации сервера.
            </p>
          </div>
        ) : (
          <>
            <section className="filters-bar">
              <div className="filters-group">
                <div className="filter-field">
                  <label htmlFor="citySelect">Город (Подразделение)</label>
                  <select
                    id="citySelect"
                    className="filter-select"
                    value={currentCity}
                    onChange={(e) => {
                      setCurrentCity(e.target.value);
                      setSelectedEmployee('ALL');
                    }}
                  >
                    {cities.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="filter-field">
                  <label htmlFor="employeeSelect">Сотрудник отдела</label>
                  <select
                    id="employeeSelect"
                    className="filter-select"
                    value={selectedEmployee}
                    onChange={(e) => setSelectedEmployee(e.target.value)}
                  >
                    <option value="ALL">Все актуальные сотрудники ({allManagers.length})</option>
                    {allManagers.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                <div className="filter-field">
                  <label htmlFor="monthSelect">Актуальный месяц в № договора</label>
                  <select
                    id="monthSelect"
                    className="filter-select"
                    value={monthCode}
                    onChange={(e) => setMonthCode(e.target.value)}
                  >
                    <option value="11">11 (Ноябрь — *-11/*)</option>
                    <option value="10">10 (Октябрь — *-10/*)</option>
                    <option value="12">12 (Декабрь — *-12/*)</option>
                    <option value="01">01 (Январь — *-01/*)</option>
                  </select>
                </div>
              </div>

              <div className="actions-group">
                <button className="btn-plan-settings" onClick={() => setIsPlanModalOpen(true)}>
                  <span>Планы сотрудников</span>
                </button>
                <button className="btn-refresh" onClick={() => syncFromServer(false)}>
                  <span>Обновить из таблицы</span>
                </button>
              </div>
            </section>

            <div className="source-notice">
              <span>
                Источники: вкладка <strong>«ПП ноябрь 2026»</strong> + лист <strong>«Ноябрь 2026»</strong> (<strong>{dealsRows.length}</strong> строк)
              </span>
              <span>{lastUpdated}</span>
            </div>

            <section className="summary-grid">
              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">План продаж на месяц</span>
                  <span className="metric-tag pp-tag">Вкладка ПП</span>
                </div>
                <div className="metric-value">{formatPaymentsCount(planMonthQty)}</div>
                <div className="metric-footer">
                  <span className="metric-hint">В количестве оплат (лист ПП)</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Кол-во оплат на актуальную дату</span>
                  <span className="metric-tag pp-tag">Вкладка ПП</span>
                </div>
                <div className="metric-value">{Math.round(actualPaymentsCount).toLocaleString('ru-RU')}</div>
                <div className="metric-footer">
                  <span className="metric-hint">Факт оплат из листа ПП</span>
                </div>
              </div>

              <div className="metric-card highlight-navy">
                <div className="metric-header">
                  <span className="metric-title">Общая сумма внесенных денег</span>
                  <span className="metric-tag">Вкладка ПП</span>
                </div>
                <div className="metric-value">{formatRub(totalMoney)}</div>
                <div className="metric-footer">
                  <span className="metric-hint">Касса из листа ПП</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Средний чек</span>
                  <span className="metric-tag pp-tag">Вкладка ПП</span>
                </div>
                <div className="metric-value">{formatRub(avgCheck)}</div>
                <div className="metric-footer">
                  <span className="metric-hint">{avgCheckHint}</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Общий план % выполнения</span>
                  <span className="metric-tag pp-tag">Вкладка ПП</span>
                </div>
                <div className="metric-value">{planExecPct.toFixed(1)}%</div>
                <div className="progress-mini">
                  <div className="progress-mini-fill" style={{ width: `${Math.min(100, Math.max(0, planExecPct))}%` }} />
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Кол-во заключ. договоров по ВКИ</span>
                  <span className="metric-tag pp-tag">Вкладка ПП</span>
                </div>
                <div className="metric-value">{Math.round(contractsVKI).toLocaleString('ru-RU')}</div>
                <div className="metric-footer">
                  <span className="metric-hint">Показатель ВКИ из листа ПП</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Кол-во заключ. договоров по ДУ</span>
                  <span className="metric-tag pp-tag">Вкладка ПП</span>
                </div>
                <div className="metric-value">{Math.round(contractsDU).toLocaleString('ru-RU')}</div>
                <div className="metric-footer">
                  <span className="metric-hint">Показатель ДУ из листа ПП</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Оплаты отдела (тариф 208 600)</span>
                  <span className="metric-tag">Тариф 208600</span>
                </div>
                <div className="metric-value">{payments208600Count.toLocaleString('ru-RU')}</div>
                <div className="metric-footer">
                  <span className="metric-hint">Только тариф 208 600</span>
                </div>
              </div>

              <div
                className="metric-card"
                style={{
                  border: '2px solid #2563EB',
                  background: 'linear-gradient(180deg, #EFF6FF 0%, #FFFFFF 100%)',
                  boxShadow: '0 4px 14px rgba(37, 99, 235, 0.14)',
                }}
              >
                <div className="metric-header">
                  <span className="metric-title" style={{ color: '#1E40AF' }}>Собрано паспортов (акт. месяц)</span>
                  <span className="metric-tag" style={{ background: '#2563EB', color: '#FFFFFF' }}>
                    208600 + ВКИ • *-{monthCode}/
                  </span>
                </div>
                <div className="metric-value" style={{ color: '#1D4ED8' }}>{passportsCount.toLocaleString('ru-RU')}</div>
                <div className="metric-footer">
                  <span className="metric-hint" style={{ color: '#1E3A8A', fontWeight: 600 }}>
                    Тариф 208 600 или ВКИ + дата в № договора (*-{monthCode}/)
                  </span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Конверсия из паспорта в оплату</span>
                  <span className="metric-tag">CR Паспорт → Оплата</span>
                </div>
                <div className="metric-value">{conversionPct.toFixed(1)}%</div>
                <div className="metric-footer">
                  <span className="metric-hint">{payments208600Count} оплат (208600) / {passportsCount} паспортов</span>
                </div>
              </div>
            </section>

            <section className="employees-section">
              <div className="section-header">
                <div>
                  <h2 className="section-title">Показатели по актуальным сотрудникам ({currentCity})</h2>
                  <p className="section-subtitle">
                    Основные показатели оплат по тарифу 208 600 из вкладки «ПП», рядом — оплаты по ДУ и ВКИ. Конверсия рассчитывается только из оплат с тарифом 208 600
                  </p>
                </div>
                <span className="metric-tag">{allManagers.length} сотрудников</span>
              </div>

              <div className="employees-table-wrap">
                <table className="employees-table">
                  <thead>
                    <tr>
                      <th>Актуальный сотрудник</th>
                      <th>План, оплат</th>
                      <th>Оплаты (тариф 208 600)</th>
                      <th>ДУ и ВКИ</th>
                      <th>Выполнение плана</th>
                      <th>Паспорта (208600, акт. мес)</th>
                      <th>Конверсия (из 208 600)</th>
                      <th>Средний чек (тариф 208 600)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allManagers.map((mgr) => {
                      const mgrRows = dealsRows.filter((r) => r.manager === mgr);
                      const mgrPaid208600Deals = mgrRows.filter((r) => isPaid(r.result) && isTariff208600(r.tariff));
                      const mgrPassports = mgrRows.filter(
                        (r) => isPassportContract(r, monthCode)
                      );

                      const ppEmp = ppEmployees[mgr];
                      const planQty = getPlanForManager(mgr);
                      const paid208600Count = ppEmp?.factQty !== undefined ? ppEmp.factQty : mgrPaid208600Deals.length;
                      const money208600 = ppEmp?.factMoney !== undefined
                        ? ppEmp.factMoney
                        : mgrPaid208600Deals.reduce((s, r) => s + r.amount, 0);

                      const duCount = ppEmp?.duQty !== undefined ? ppEmp.duQty : mgrRows.filter((r) => isPaid(r.result) && isDU(r)).length;
                      const vkiCount = ppEmp?.vkiQty !== undefined ? ppEmp.vkiQty : mgrRows.filter((r) => isPaid(r.result) && isVKI(r)).length;

                      const planPct = planQty > 0 ? (paid208600Count / planQty) * 100 : 0;
                      const convPct = mgrPassports.length > 0 ? (paid208600Count / mgrPassports.length) * 100 : 0;
                      const avgCheckEmp = paid208600Count > 0 ? money208600 / paid208600Count : 0;

                      const pctClass = planPct >= 70 ? 'pct-high' : planPct >= 40 ? 'pct-mid' : 'pct-low';
                      const initials = mgr.split(' ').slice(0, 2).map((p) => p[0]).join('');

                      return (
                        <tr key={mgr} className={selectedEmployee === mgr ? 'selected-row' : ''}>
                          <td>
                            <div className="emp-name-cell">
                              <div className="emp-avatar">{initials}</div>
                              <div>
                                <div>{mgr}</div>
                                <div style={{ fontSize: '11.5px', fontWeight: 500, color: 'var(--nssd-text-muted)' }}>
                                  Касса (208 600): {formatRub(money208600)}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <input
                              type="number"
                              step="1"
                              min="0"
                              className="plan-input-inline"
                              value={planQty}
                              onChange={(e) => handlePlanChange(mgr, e.target.value)}
                            />
                          </td>
                          <td>
                            <strong style={{ fontSize: '15px', color: 'var(--nssd-navy)' }}>{paid208600Count}</strong>
                            <span style={{ fontSize: '11px', color: 'var(--nssd-blue)', display: 'block', fontWeight: 600 }}>
                              тариф 208 600 (лист ПП)
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: 'var(--nssd-navy)', background: '#F1F5F9', padding: '3px 8px', borderRadius: '6px', width: 'fit-content' }}>
                                ДУ: <strong>{duCount}</strong>
                              </span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: '#6D28D9', background: '#EDE9FE', padding: '3px 8px', borderRadius: '6px', width: 'fit-content' }}>
                                ВКИ: <strong>{vkiCount}</strong>
                              </span>
                            </div>
                          </td>
                          <td>
                            <div className="emp-bar-wrap">
                              <span className={`pct-pill ${pctClass}`}>{planPct.toFixed(1)}%</span>
                              <div className="emp-bar-bg">
                                <div className="emp-bar-fill" style={{ width: `${Math.min(100, planPct)}%` }} />
                              </div>
                            </div>
                          </td>
                          <td>
                            <strong>{mgrPassports.length}</strong>
                          </td>
                          <td>
                            <span className="pct-pill pct-mid">{convPct.toFixed(1)}%</span>
                            <span style={{ fontSize: '11px', color: 'var(--nssd-text-muted)', marginLeft: '4px' }}>
                              ({paid208600Count}/{mgrPassports.length})
                            </span>
                          </td>
                          <td>
                            <strong>{formatRub(avgCheckEmp)}</strong>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="app-footer">
        <span>© 2026 НССД — Рабочий центр отделов продаж (Next.js + Google Sheets API)</span>
        <span>ЦЕНТР • ЮГ • СЕВЕР</span>
      </footer>

      {isPlanModalOpen && (
        <div className="modal-backdrop open" onClick={() => setIsPlanModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">Индивидуальные планы сотрудников в оплатах ({currentCity})</h3>
            <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
              {allManagers.map((mgr) => (
                <div key={mgr} className="modal-row">
                  <strong>{mgr}</strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      className="plan-input-inline"
                      value={getPlanForManager(mgr)}
                      onChange={(e) => handlePlanChange(mgr, e.target.value)}
                    />
                    <span style={{ fontSize: '12px', color: 'var(--nssd-text-muted)' }}>оплат</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setIsPlanModalOpen(false)}>Закрыть</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
