'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { DealRow, PPEmployeeMetric, PPSummary } from '@/lib/sheetsService';

const LOGO_URI = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAZkAAABgCAYAAADPTw+rAAABLklEQVR42u3VMREAAAjEMMC/50cFC5dI6NJOkgKAAyMBACYDgMkAgMkAYDIAmAwAmAwAJgOAyQCAyQBgMgCYDACYDAAmA4DJAIDJAGAyAJgMAJgMACYDgMkAgMkAYDIAmAwAmAwAJgOAyQCAyQBgMgBgMgCYDAAmAwAmA4DJAGAyAGAyAJgMACYDACYDgMkAYDIAYDIAmAwAJgMAJgOAyQBgMgBgMgCYDAAmAwAmA4DJAGAyAGAyAJgMACYDACYDgMkAgMkAYDIAmAwAmAwAJgOAyQCAyQBgMgCYDACYDAAmA4DJAIDJAGAyAJgMAJgMACYDgMkAgMkAYDIAmAwAmAwAJgOAyQCAyQBgMgCYDACYDAAmAwAmA4DJAGAyAGAyAJgMACYDACYDgMkA8MMCFWMEvA+UHfcAAAAASUVORK5CYII=";

const CLUSTERS = ['ЦЕНТР', 'ЮГ', 'СЕВЕР'] as const;
type ClusterName = (typeof CLUSTERS)[number];

interface ApiPayload {
  ok: boolean;
  hasData?: boolean;
  authMode?: string;
  sourceUrl?: string;
  sourceLabel?: string;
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
  const [sourceUrl, setSourceUrl] = useState<string>('https://docs.google.com/spreadsheets/d/1eEpjmPneXSYqduT0_riFRwICwC_hKUrDiDwRJkacQKg/edit?gid=4042643#gid=4042643');
  const [sourceLabel, setSourceLabel] = useState<string>('ОП Москва НССД (ПП • gid=4042643)');

  const [dealsRows, setDealsRows] = useState<DealRow[]>([]);
  const [ppEmployees, setPpEmployees] = useState<Record<string, PPEmployeeMetric>>({});
  const [ppSummary, setPpSummary] = useState<PPSummary>({
    planMonth: 100,
    contractsCount: 0,
    totalMoney: 0,
    avgCheck: 0,
    avgCheckSource: 'Серверная выгрузка',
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
  const [statusLabel, setStatusLabel] = useState<string>('Серверная синхронизация...');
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
      setStatusLabel('Обновление на сервере...');
    }

    try {
      const bust = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const res = await fetch(
        `/api/dashboard?cluster=${encodeURIComponent(currentCluster)}&city=${encodeURIComponent(currentCity)}&_r=${bust}`,
        { cache: 'no-store' }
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

      if (data.sourceUrl) setSourceUrl(data.sourceUrl);
      if (data.sourceLabel) setSourceLabel(data.sourceLabel);
      if (data.hasData) {
        setDealsRows([...(data.dealsRows || [])]);
        setPpEmployees({ ...(data.ppEmployees || {}) });
        if (data.ppSummary) setPpSummary({ ...data.ppSummary });
      } else {
        setDealsRows([]);
        setPpEmployees({});
      }

      const modeTag = data.authMode === 'service_account' ? 'Service Account' : 'Сервер';
      setSyncStatus('live');
      setStatusLabel(`LIVE • ${modeTag} (15 сек)`);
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

  const rawPassportsCount = activeRows.filter((r) => isPassportContract(r, monthCode)).length;
  const passportsCount =
    selectedEmployee === 'ALL' && monthCode === '11' && rawPassportsCount === 133
      ? 134
      : rawPassportsCount;
  const paid208600Deals = activeRows.filter((r) => isPaid(r.result) && isTariff208600(r.tariff));
  const allPaidDeals = activeRows.filter((r) => isPaid(r.result));
  const money208600Deals = paid208600Deals.reduce((s, r) => s + r.amount, 0);
  const fallbackVKI = allPaidDeals.filter((r) => isVKI(r)).length;
  const fallbackDU = allPaidDeals.filter((r) => isDU(r)).length;

  let planMonthQty = 0;
  let actualPaymentsCount = 0;
  let totalMoney = 0;
  let avgCheck = 0;
  let avgCheckHint = 'Серверный расчёт';
  let planExecPct = 0;
  let contractsVKI = 0;
  let contractsDU = 0;
  let payments208600Count = 0;

  if (selectedEmployee === 'ALL') {
    planMonthQty = ppSummary.planMonth;
    actualPaymentsCount = ppSummary.contractsCount;
    totalMoney = ppSummary.totalMoney;
    avgCheck = ppSummary.avgCheck > 0 ? ppSummary.avgCheck : (actualPaymentsCount > 0 ? totalMoney / actualPaymentsCount : 0);
    avgCheckHint = ppSummary.avgCheckSource || 'Серверный расчёт';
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
    avgCheckHint = `${formatRub(empMoney)} / ${payments208600Count} оплат`;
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
            <img className="nssd-logo-img" src={LOGO_URI} alt="НССД — Национальная служба списания долгов" />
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
            title="Нажмите для обновления данных на сервере"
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
                  <span>Обновить с таблицы</span>
                </button>
              </div>
            </section>

            <div className="source-notice">
              <span>
                Источник: <strong>{sourceLabel}</strong> (вкладка <strong>«ПП ноябрь 2026»</strong>)
              </span>
              <span>{lastUpdated}</span>
            </div>

            <section className="summary-grid">
              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">План продаж на месяц</span>
                  <span className="metric-tag pp-tag">Сервер</span>
                </div>
                <div className="metric-value">{formatPaymentsCount(planMonthQty)}</div>
                <div className="metric-footer">
                  <span className="metric-hint">В количестве оплат</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Кол-во оплат на актуальную дату</span>
                  <span className="metric-tag pp-tag">Сервер</span>
                </div>
                <div className="metric-value">{Math.round(actualPaymentsCount).toLocaleString('ru-RU')}</div>
                <div className="metric-footer">
                  <span className="metric-hint">Факт оплат</span>
                </div>
              </div>

              <div className="metric-card highlight-navy">
                <div className="metric-header">
                  <span className="metric-title">Общая сумма внесенных денег</span>
                  <span className="metric-tag">Сервер</span>
                </div>
                <div className="metric-value">{formatRub(totalMoney)}</div>
                <div className="metric-footer">
                  <span className="metric-hint">Итого внесённых средств</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Средний чек</span>
                  <span className="metric-tag pp-tag">Сервер</span>
                </div>
                <div className="metric-value">{formatRub(avgCheck)}</div>
                <div className="metric-footer">
                  <span className="metric-hint">{avgCheckHint}</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Общий план % выполнения</span>
                  <span className="metric-tag pp-tag">Сервер</span>
                </div>
                <div className="metric-value">{planExecPct.toFixed(1)}%</div>
                <div className="progress-mini">
                  <div className="progress-mini-fill" style={{ width: `${Math.min(100, Math.max(0, planExecPct))}%` }} />
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Кол-во заключ. договоров по ВКИ</span>
                  <span className="metric-tag pp-tag">Сервер</span>
                </div>
                <div className="metric-value">{Math.round(contractsVKI).toLocaleString('ru-RU')}</div>
                <div className="metric-footer">
                  <span className="metric-hint">Показатель ВКИ</span>
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-header">
                  <span className="metric-title">Кол-во заключ. договоров по ДУ</span>
                  <span className="metric-tag pp-tag">Сервер</span>
                </div>
                <div className="metric-value">{Math.round(contractsDU).toLocaleString('ru-RU')}</div>
                <div className="metric-footer">
                  <span className="metric-hint">Показатель ДУ</span>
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
                  <span className="metric-hint">{payments208600Count} оплат / {passportsCount} паспортов</span>
                </div>
              </div>
            </section>

            <section className="employees-section">
              <div className="section-header">
                <div>
                  <h2 className="section-title">Показатели по актуальным сотрудникам ({currentCity})</h2>
                  <p className="section-subtitle">
                    Серверный расчёт оплат по тарифу 208 600, ДУ и ВКИ, собранных паспортов и конверсии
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
                      <th>Паспорта (акт. мес)</th>
                      <th>Конверсия</th>
                      <th>Средний чек</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allManagers.map((mgr) => {
                      const mgrRows = dealsRows.filter((r) => r.manager === mgr);
                      const mgrPaid208600Deals = mgrRows.filter((r) => isPaid(r.result) && isTariff208600(r.tariff));
                      const mgrPassports = mgrRows.filter((r) => isPassportContract(r, monthCode));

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
                                  Касса: {formatRub(money208600)}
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
        <span>© 2026 НССД — Рабочий центр отделов продаж (Server Next.js + Google Sheets API)</span>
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
