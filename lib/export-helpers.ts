import { CompanyAnalysis } from './types';

export function exportAnalysisToJSON(data: CompanyAnalysis) {
  const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
    JSON.stringify(data, null, 2)
  )}`;
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', jsonString);
  downloadAnchor.setAttribute(
    'download',
    `${data.tickerSymbol || 'EQUITY'}_Institutional_Analysis_${new Date().toISOString().split('T')[0]}.json`
  );
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

export function exportAnalysisToMarkdown(data: CompanyAnalysis) {
  let md = `# ${data.companyName} (${data.tickerSymbol})\n`;
  md += `**Exchange:** ${data.exchange} | **Sector:** ${data.sector} | **Category:** ${data.marketCapCategory}\n`;
  md += `**LTP:** ${data.currentPriceApprox || 'N/A'} | **Last Updated:** ${data.lastUpdated || 'N/A'}\n\n`;
  md += `---\n\n`;

  md += `## 1. Executive Snapshot & Business Anatomy\n`;
  data.section1.whatDoesCompanyDo.forEach((b) => (md += `- ${b}\n`));
  md += `\n**Revenue Engines:** ${data.section1.whereDoesRevenueComeFrom}\n\n`;

  md += `## 2. Financial Performance & Return Ratios\n`;
  md += `- **Revenue:** ${data.section2.keyMetrics.revenueLatest || 'N/A'} (${data.section2.keyMetrics.revenueGrowthYoY || ''})\n`;
  md += `- **EBITDA Margin:** ${data.section2.keyMetrics.ebitdaMargin || 'N/A'}\n`;
  md += `- **PAT (Net Profit):** ${data.section2.keyMetrics.netProfitPAT || 'N/A'} (${data.section2.keyMetrics.patGrowthYoY || ''})\n`;
  md += `- **ROCE:** ${data.section2.keyMetrics.roce || 'N/A'} | **ROE:** ${data.section2.keyMetrics.roe || 'N/A'}\n`;
  md += `- **Debt / Equity:** ${data.section2.keyMetrics.debtToEquity || 'N/A'}\n\n`;

  md += `## 3. Competitive Moats\n`;
  data.section4.strengths.forEach((s) => {
    md += `### ${s.title} [${s.moatType || 'Moat'}]\n`;
    s.bulletPoints.forEach((b) => (md += `- ${b}\n`));
  });

  md += `\n## 4. Key Risks & Vulnerabilities\n`;
  data.section5.weaknesses.forEach((w) => {
    md += `### ${w.title} [${w.riskCategory || 'Risk'}]\n`;
    w.bulletPoints.forEach((b) => (md += `- ${b}\n`));
  });

  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute(
    'download',
    `${data.tickerSymbol || 'EQUITY'}_Dossier_${new Date().toISOString().split('T')[0]}.md`
  );
  document.body.appendChild(link);
  link.click();
  link.remove();
}
