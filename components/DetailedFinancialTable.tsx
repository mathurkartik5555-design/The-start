'use client';

import React, { useState } from 'react';
import { CompanyAnalysis, DetailedStatement } from '@/lib/types';
import {
  FileSpreadsheet,
  TrendingUp,
  Download,
  Info,
  ChevronDown,
  ChevronUp,
  Coins,
  Receipt,
  Scale,
} from 'lucide-react';
import { formatParentheses } from '@/lib/formatters';

interface DetailedFinancialTableProps {
  analysis: CompanyAnalysis;
}

export default function DetailedFinancialTable({ analysis }: DetailedFinancialTableProps) {
  const stmt = analysis.section2.detailedStatement;
  const km = analysis.section2.keyMetrics;

  const periods = stmt?.periods || ['FY22', 'FY23', 'FY24', 'LTM / FY25 (E)'];

  return (
    <div className="rounded-2xl bg-[#0d0d12] border border-zinc-800 p-5 sm:p-6 space-y-5 shadow-2xl font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <h3 className="text-base font-bold text-white tracking-wide uppercase font-mono">
              Audited P&L, Margin Dynamics & Free Cash Flow
            </h3>
          </div>
          <p className="text-xs text-zinc-400 mt-0.5 font-mono">
            Standard Rupee Notation (₹ Cr) &bull; Consolidated Group Disclosures
          </p>
        </div>
      </div>

      <div className="overflow-x-auto no-scrollbar">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-zinc-800 text-[11px] font-mono uppercase text-zinc-400">
              <th className="py-2.5 pr-4 font-semibold">Financial Line Item</th>
              {periods.map((p, i) => (
                <th key={i} className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">
                  {formatParentheses(p)}
                </th>
              ))}
              <th className="py-2.5 pl-4 text-right font-semibold">YoY / Dynamics</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-900/80 font-mono text-zinc-200">
            {stmt?.revenue && (
              <tr className="hover:bg-zinc-900/40 transition-colors">
                <td className="py-2.5 pr-4 font-bold text-white">{stmt.revenue.line}</td>
                {stmt.revenue.values.map((v, i) => (
                  <td key={i} className="py-2.5 px-3 text-right text-emerald-400 font-bold">
                    {formatParentheses(v)}
                  </td>
                ))}
                <td className="py-2.5 pl-4 text-right text-emerald-400">{stmt.revenue.yoyGrowth || ''}</td>
              </tr>
            )}

            {stmt?.grossProfit && (
              <tr className="hover:bg-zinc-900/40 transition-colors">
                <td className="py-2.5 pr-4 font-bold text-teal-300">{stmt.grossProfit.line}</td>
                {stmt.grossProfit.values.map((v, i) => (
                  <td key={i} className="py-2.5 px-3 text-right text-teal-300">
                    {formatParentheses(v)}
                  </td>
                ))}
                <td className="py-2.5 pl-4 text-right text-teal-400">{stmt.grossProfit.margin || ''}</td>
              </tr>
            )}

            {stmt?.ebitda && (
              <tr className="hover:bg-zinc-900/40 transition-colors">
                <td className="py-2.5 pr-4 font-bold text-emerald-400">{stmt.ebitda.line}</td>
                {stmt.ebitda.values.map((v, i) => (
                  <td key={i} className="py-2.5 px-3 text-right text-emerald-400 font-bold">
                    {formatParentheses(v)}
                  </td>
                ))}
                <td className="py-2.5 pl-4 text-right text-emerald-400">{stmt.ebitda.margin || ''}</td>
              </tr>
            )}

            {stmt?.pat && (
              <tr className="hover:bg-zinc-900/40 transition-colors bg-emerald-950/10">
                <td className="py-2.5 pr-4 font-bold text-white">{stmt.pat.line}</td>
                {stmt.pat.values.map((v, i) => (
                  <td key={i} className="py-2.5 px-3 text-right text-white font-bold">
                    {formatParentheses(v)}
                  </td>
                ))}
                <td className="py-2.5 pl-4 text-right text-emerald-400">{stmt.pat.margin || ''}</td>
              </tr>
            )}

            {stmt?.fcff && (
              <tr className="hover:bg-zinc-900/40 transition-colors bg-teal-950/20">
                <td className="py-2.5 pr-4 font-bold text-teal-300">{stmt.fcff.line}</td>
                {stmt.fcff.values.map((v, i) => (
                  <td key={i} className="py-2.5 px-3 text-right text-teal-300 font-bold">
                    {formatParentheses(v)}
                  </td>
                ))}
                <td className="py-2.5 pl-4 text-right text-teal-400">{stmt.fcff.margin || ''}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
