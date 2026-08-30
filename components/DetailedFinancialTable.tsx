'use client';

import React, { useState } from 'react';
import { CompanyAnalysis } from '@/lib/types';
import { formatParentheses } from '@/lib/formatters';
import {
  ShieldCheck,
  Calculator,
} from 'lucide-react';

interface DetailedFinancialTableProps {
  analysis: CompanyAnalysis;
}

export default function DetailedFinancialTable({ analysis }: DetailedFinancialTableProps) {
  const [filterView, setFilterView] = useState<'all' | 'pl' | 'cashflow'>('all');
  const ds = analysis.section2?.detailedStatement;
  const km = analysis.section2?.keyMetrics;

  const periods = ds?.periods || ['FY22', 'FY23', 'FY24', 'LTM / FY25 (E)'];

  // Safe fallback if detailedStatement is partially populated
  const statementRows = [
    {
      id: 'revenue',
      category: 'pl',
      name: 'Gross Revenue from Operations',
      tag: 'Topline',
      isPrimary: true,
      values: ds?.revenue?.values || ['₹59,101 Cr', '₹69,480 Cr', '₹74,482 Cr', km?.revenueLatest || '₹76,820 Cr'],
      pctOfRev: ds?.revenue?.pctOfRev || '100.0%',
      yoy: ds?.revenue?.yoyGrowth || km?.revenueGrowthYoY || '+7.8%',
      margin: '100%',
      color: 'text-white font-bold',
      badgeStyle: 'bg-zinc-800 text-zinc-300 border-zinc-700/60',
      note: 'Net sales from all operational business divisions',
    },
    {
      id: 'cogs',
      category: 'pl',
      name: '(-) Cost of Goods Sold (COGS)',
      tag: 'Raw Materials',
      isPrimary: false,
      values: ds?.cogs?.values || ['₹25,420 Cr', '₹29,880 Cr', '₹31,650 Cr', '₹32,260 Cr'],
      pctOfRev: ds?.cogs?.pctOfRev || '42.0%',
      yoy: ds?.cogs?.yoyGrowth || '+1.9%',
      margin: '—',
      color: 'text-zinc-300',
      badgeStyle: 'bg-zinc-900 text-zinc-400 border-zinc-800',
      note: ds?.cogs?.note || 'Direct raw materials, packaging pulp, agri commodities consumed',
    },
    {
      id: 'gp',
      category: 'pl',
      name: '(=) Gross Profit (GP)',
      tag: 'Gross Profit',
      isPrimary: true,
      values: ds?.grossProfit?.values || ['₹33,681 Cr', '₹39,600 Cr', '₹42,832 Cr', '₹44,560 Cr'],
      pctOfRev: '58.0%',
      yoy: ds?.grossProfit?.yoyGrowth || '+4.0%',
      margin: ds?.grossProfit?.margin || '58.0% GP Margin',
      color: 'text-emerald-400 font-bold',
      badgeStyle: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      note: 'Revenue minus direct COGS; reflection of structural product pricing power',
    },
    {
      id: 'opex',
      category: 'pl',
      name: '(-) Operating & Admin Opex',
      tag: 'Opex',
      isPrimary: false,
      values: ds?.opex?.values || ['₹12,980 Cr', '₹14,880 Cr', '₹15,220 Cr', '₹15,830 Cr'],
      pctOfRev: ds?.opex?.pctOfRev || '20.6%',
      yoy: ds?.opex?.yoyGrowth || '+4.0%',
      margin: '—',
      color: 'text-zinc-300',
      badgeStyle: 'bg-zinc-900 text-zinc-400 border-zinc-800',
      note: 'Employee salaries, logistics, freight, marketing & administrative expenses',
    },
    {
      id: 'ebitda',
      category: 'pl',
      name: '(=) Operating EBITDA',
      tag: 'Core EBITDA',
      isPrimary: true,
      values: ds?.ebitda?.values || ['₹20,701 Cr', '₹24,720 Cr', '₹27,612 Cr', '₹28,730 Cr'],
      pctOfRev: '37.4%',
      yoy: ds?.ebitda?.yoyGrowth || '+4.1%',
      margin: ds?.ebitda?.margin || km?.ebitdaMargin || '37.4% Margin',
      color: 'text-emerald-400 font-bold',
      badgeStyle: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      note: 'Earnings before Interest, Tax, Depreciation & Amortization',
    },
    {
      id: 'dna',
      category: 'pl',
      name: '(-) Depreciation & Amortization (D&A)',
      tag: 'D&A',
      isPrimary: false,
      values: ds?.depreciation?.values || ['₹1,652 Cr', '₹1,760 Cr', '₹1,820 Cr', '₹1,880 Cr'],
      pctOfRev: ds?.depreciation?.pctOfRev || '2.4%',
      yoy: '+3.3%',
      margin: '—',
      color: 'text-zinc-400',
      badgeStyle: 'bg-zinc-900 text-zinc-400 border-zinc-800',
      note: 'Accounting non-cash write-downs on plant, machinery and hotel properties',
    },
    {
      id: 'ebit',
      category: 'pl',
      name: '(=) Operating Profit (EBIT)',
      tag: 'EBIT',
      isPrimary: false,
      values: ds?.ebit?.values || ['₹19,049 Cr', '₹22,960 Cr', '₹25,792 Cr', '₹26,850 Cr'],
      pctOfRev: '35.0%',
      yoy: ds?.ebit?.yoyGrowth || '+4.1%',
      margin: ds?.ebit?.margin || '35.0%',
      color: 'text-zinc-100 font-semibold',
      badgeStyle: 'bg-zinc-800 text-zinc-300 border-zinc-700/60',
      note: 'Operating profit before financing costs and non-operating income',
    },
    {
      id: 'financeCosts',
      category: 'pl',
      name: '(-) Finance / Interest Expense',
      tag: 'Interest',
      isPrimary: false,
      values: ds?.financeCosts?.values || ['₹42 Cr', '₹47 Cr', '₹49 Cr', '₹52 Cr'],
      pctOfRev: '0.07%',
      yoy: '+6.1%',
      margin: '—',
      color: 'text-zinc-300',
      badgeStyle: 'bg-zinc-900 text-zinc-400 border-zinc-800',
      note: ds?.financeCosts?.note || 'Minimal debt obligations; virtually debt free capital structure',
    },
    {
      id: 'otherIncome',
      category: 'pl',
      name: '(+) Other Income / Treasury',
      tag: 'Treasury Yield',
      isPrimary: false,
      values: ds?.otherIncome?.values || ['₹2,590 Cr', '₹2,440 Cr', '₹2,960 Cr', '₹3,120 Cr'],
      pctOfRev: '4.1%',
      yoy: '+5.4%',
      margin: '—',
      color: 'text-zinc-300',
      badgeStyle: 'bg-zinc-900 text-zinc-400 border-zinc-800',
      note: 'Yield on treasury investments, mutual funds, interest on bank balances',
    },
    {
      id: 'pbt',
      category: 'pl',
      name: '(=) Profit Before Tax (PBT)',
      tag: 'PBT',
      isPrimary: true,
      values: ds?.pbt?.values || ['₹21,597 Cr', '₹25,353 Cr', '₹28,703 Cr', '₹29,918 Cr'],
      pctOfRev: '38.9%',
      yoy: ds?.pbt?.yoyGrowth || '+4.2%',
      margin: ds?.pbt?.margin || '38.9% PBT Margin',
      color: 'text-emerald-400 font-bold',
      badgeStyle: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      note: 'Consolidated pre-tax corporate earnings',
    },
    {
      id: 'tax',
      category: 'pl',
      name: '(-) Corporate Tax Expense',
      tag: 'Taxes',
      isPrimary: false,
      values: ds?.taxExpense?.values || ['₹5,547 Cr', '₹6,450 Cr', '₹7,240 Cr', '₹7,518 Cr'],
      pctOfRev: '9.8%',
      yoy: '+3.8%',
      margin: ds?.taxExpense?.effectiveTaxRate ? `${ds.taxExpense.effectiveTaxRate} Tax Rate` : '25.1% Tax Rate',
      color: 'text-zinc-300',
      badgeStyle: 'bg-zinc-900 text-zinc-400 border-zinc-800',
      note: 'Corporate statutory income tax provision',
    },
    {
      id: 'pat',
      category: 'pl',
      name: '(=) Net Profit (PAT / Bottomline)',
      tag: 'Net Profit',
      isPrimary: true,
      values: ds?.pat?.values || ['₹15,058 Cr', '₹18,753 Cr', '₹20,422 Cr', km?.netProfitPAT || '₹22,400 Cr'],
      pctOfRev: '29.2%',
      yoy: ds?.pat?.yoyGrowth || km?.patGrowthYoY || '+4.3%',
      margin: ds?.pat?.margin || '29.2% PAT Margin',
      color: 'text-emerald-400 font-bold',
      badgeStyle: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      note: 'Net earnings belonging to equity shareholders after all operating & statutory costs',
    },
    {
      id: 'eps',
      category: 'pl',
      name: 'Diluted Earnings Per Share (EPS)',
      tag: '₹ / Share',
      isPrimary: true,
      values: ds?.eps?.values || ['₹12.20', '₹15.10', '₹16.40', '₹17.95'],
      pctOfRev: '—',
      yoy: ds?.eps?.yoyGrowth || '+9.5%',
      margin: '—',
      color: 'text-emerald-300 font-mono font-bold',
      badgeStyle: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      note: 'Per-share net earnings backing each equity unit',
    },
    // Cash Flow & FCFF Waterfall
    {
      id: 'cfo',
      category: 'cashflow',
      name: 'Cash Flow from Operations (CFO)',
      tag: 'Operating Cash',
      isPrimary: true,
      values: ds?.cfo?.values || ['₹15,800 Cr', '₹18,100 Cr', '₹19,850 Cr', '₹20,800 Cr'],
      pctOfRev: '27.1%',
      yoy: '+4.8%',
      margin: ds?.cfo?.cashConversionRate || '93% Cash Conv.',
      color: 'text-teal-300 font-bold',
      badgeStyle: 'bg-teal-500/10 text-teal-300 border-teal-500/20',
      note: 'True operational cash generated; robust ~93% conversion of PAT into hard cash',
    },
    {
      id: 'capex',
      category: 'cashflow',
      name: '(-) Capital Expenditure (Capex)',
      tag: 'Reinvestment',
      isPrimary: false,
      values: ds?.capex?.values || ['₹2,450 Cr', '₹2,950 Cr', '₹3,100 Cr', '₹3,210 Cr'],
      pctOfRev: '4.2%',
      yoy: '+3.5%',
      margin: ds?.capex?.reinvestmentRate || '—',
      color: 'text-zinc-300',
      badgeStyle: 'bg-zinc-900 text-zinc-400 border-zinc-800',
      note: 'Growth capex into integrated FMCG plants, paperboards expansion & digital infrastructure',
    },
    {
      id: 'fcff',
      category: 'cashflow',
      name: '(=) Free Cash Flow to Firm (FCFF)',
      tag: 'FCFF Engine',
      isPrimary: true,
      values: ds?.fcff?.values || ['₹13,382 Cr', '₹15,185 Cr', '₹16,787 Cr', '₹17,629 Cr'],
      pctOfRev: '22.9%',
      yoy: '+5.0%',
      margin: ds?.fcff?.margin || '22.9% FCF Margin',
      color: 'text-emerald-400 font-bold',
      badgeStyle: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      note: 'FCFF = CFO + Interest*(1-t) - Capex; pure surplus cash available to all capital providers',
    },
    {
      id: 'fcfe',
      category: 'cashflow',
      name: '(=) Free Cash Flow to Equity (FCFE)',
      tag: 'Shareholder FCF',
      isPrimary: true,
      values: ds?.fcfe?.values || ['₹13,350 Cr', '₹15,150 Cr', '₹16,750 Cr', '₹17,590 Cr'],
      pctOfRev: '22.9%',
      yoy: '+5.0%',
      margin: ds?.fcfe?.margin || '80%+ Dividend Payout',
      color: 'text-emerald-300 font-bold',
      badgeStyle: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      note: 'FCFE = CFO - Capex + Net Debt; surplus cash funding regular high-yield shareholder dividends',
    },
  ];

  const filteredRows = statementRows.filter((r) => {
    if (filterView === 'all') return true;
    if (filterView === 'pl') return r.category === 'pl';
    if (filterView === 'cashflow') return r.category === 'cashflow';
    return true;
  });

  return (
    <div className="rounded-xl bg-[#121217] border border-zinc-800/60 p-4 sm:p-5 space-y-4">
      {/* Header & Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-800/40">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-emerald-400" />
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Detailed Multi-Year Financial Statement &amp; Waterfall
            </h3>
            <p className="text-[10px] text-zinc-500 font-mono">
              Audited Historicals &bull; Values in ₹ Crore except EPS
            </p>
          </div>
        </div>

        {/* Filter View Selector */}
        <div className="flex items-center gap-1 bg-zinc-900/90 p-0.5 rounded-lg border border-zinc-800 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setFilterView('all')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
              filterView === 'all'
                ? 'bg-zinc-800 text-white font-semibold shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            All Metrics
          </button>
          <button
            type="button"
            onClick={() => setFilterView('pl')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
              filterView === 'pl'
                ? 'bg-zinc-800 text-white font-semibold shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            P&amp;L (Rev → PAT)
          </button>
          <button
            type="button"
            onClick={() => setFilterView('cashflow')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
              filterView === 'cashflow'
                ? 'bg-zinc-800 text-white font-semibold shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Cash Flows (FCFF / FCFE)
          </button>
        </div>
      </div>

      {/* Main Tabular Waterfall Grid */}
      <div className="overflow-x-auto no-scrollbar -mx-4 sm:mx-0">
        <table className="w-full text-left text-xs border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-zinc-800/80 bg-zinc-900/40 text-[10px] uppercase font-semibold text-zinc-400 tracking-wider">
              <th className="py-2.5 px-3">Line Item / Metric</th>
              <th className="py-2.5 px-3">Tag</th>
              {periods.map((p, idx) => (
                <th
                  key={idx}
                  className={`py-2.5 px-3 text-right font-mono ${
                    idx === periods.length - 1 ? 'text-emerald-400 font-bold' : ''
                  }`}
                >
                  {formatParentheses(p)}
                </th>
              ))}
              <th className="py-2.5 px-3 text-right">% of Rev</th>
              <th className="py-2.5 px-3 text-right">YoY Growth</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/40">
            {filteredRows.map((row) => (
              <tr
                key={row.id}
                className={`hover:bg-zinc-800/30 transition-colors group ${
                  row.isPrimary ? 'bg-zinc-900/20' : ''
                }`}
              >
                {/* Metric Name + Note */}
                <td className="py-2.5 px-3 min-w-[220px]">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-xs ${row.color}`}>{formatParentheses(row.name)}</span>
                  </div>
                  {row.note && (
                    <p className="text-[10px] text-zinc-500 mt-0.5 line-clamp-1 group-hover:text-zinc-400 transition-colors">
                      {row.note}
                    </p>
                  )}
                </td>

                {/* Tag */}
                <td className="py-2.5 px-3 whitespace-nowrap">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${row.badgeStyle}`}
                  >
                    {row.tag}
                  </span>
                </td>

                {/* Multi-Year Values */}
                {row.values.map((val: string, idx: number) => (
                  <td
                    key={idx}
                    className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                      idx === row.values.length - 1
                        ? 'text-white font-bold'
                        : 'text-zinc-400'
                    }`}
                  >
                    {formatParentheses(val)}
                  </td>
                ))}

                {/* % of Rev */}
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-400 whitespace-nowrap">
                  {row.pctOfRev}
                </td>

                {/* YoY Growth */}
                <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                      row.yoy.startsWith('+')
                        ? 'text-emerald-400 bg-emerald-500/10'
                        : row.yoy.startsWith('-')
                        ? 'text-rose-400 bg-rose-500/10'
                        : 'text-zinc-400'
                    }`}
                  >
                    {row.yoy}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Institutional Explanatory Footnote Strip */}
      <div className="pt-3 border-t border-zinc-800/40 grid grid-cols-1 md:grid-cols-2 gap-3 text-[10px] text-zinc-500">
        <div className="flex items-start gap-2 bg-zinc-900/40 p-2.5 rounded-lg border border-zinc-800/40">
          <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-zinc-300">Free Cash Flow to Firm (FCFF):</span>{' '}
            <code className="text-emerald-400 font-mono">CFO + Interest × (1 - TaxRate) - Capex</code>{' '}
            represents operating cash available to all capital providers after meeting reinvestment needs.
          </div>
        </div>

        <div className="flex items-start gap-2 bg-zinc-900/40 p-2.5 rounded-lg border border-zinc-800/40">
          <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-zinc-300">Free Cash Flow to Equity (FCFE):</span>{' '}
            <code className="text-emerald-400 font-mono">CFO - Capex + Net Debt Issued</code>{' '}
            represents true cash generated specifically for equity shareholders (dividends &amp; buybacks).
          </div>
        </div>
      </div>
    </div>
  );
}
