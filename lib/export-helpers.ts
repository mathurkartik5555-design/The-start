import { CompanyAnalysis } from '@/lib/types';
import { formatMultiplier } from '@/lib/formatters';
import jsPDF from 'jspdf';

function normalizeMetricText(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return 'N/A';
  const str = String(val).trim();
  if (!str || str === '—' || str === '-' || /^(?:n\/?a|—|-)x$/i.test(str) || str.toUpperCase() === 'N/A') {
    return 'N/A';
  }
  return str;
}

function formatSafeMultiple(val: string | number | null | undefined): string {
  const normalized = normalizeMetricText(val);
  if (normalized === 'N/A') return 'N/A';
  const formatted = formatMultiplier(normalized);
  return !formatted || formatted === '—' || /^(?:n\/?a|—|-)x$/i.test(formatted) ? 'N/A' : formatted;
}

export function exportAnalysisAsMarkdown(analysis: CompanyAnalysis): string {
  const km = analysis.section2?.keyMetrics;
  const revLatest = normalizeMetricText(km?.revenueLatest);
  const revGrowth = normalizeMetricText(km?.revenueGrowthYoY);
  const ebitdaMargin = normalizeMetricText(km?.ebitdaMargin);
  const patLatest = normalizeMetricText(km?.netProfitPAT);
  const patGrowth = normalizeMetricText(km?.patGrowthYoY);
  const roce = normalizeMetricText(km?.roce);
  const roe = normalizeMetricText(km?.roe);
  const debtToEquity = normalizeMetricText(km?.debtToEquity);
  const peFormatted = formatSafeMultiple(km?.peRatio);
  const pbFormatted = formatSafeMultiple(km?.pbRatio);

  return `# FINANCIALIST EQUITY RESEARCH REPORT
## ${analysis.companyName} (${analysis.tickerSymbol} - ${analysis.exchange})
- **Sector**: ${normalizeMetricText(analysis.sector)} | **Industry**: ${normalizeMetricText(analysis.industry)}
- **Market Cap**: ${normalizeMetricText(analysis.marketCapCategory)} | **Price**: ${normalizeMetricText(analysis.currentPriceApprox)}
- **Report Date**: ${normalizeMetricText(analysis.lastUpdated)} | **Grounded**: ${normalizeMetricText(analysis.searchGroundedDate)}

---

### SECTION 1: Company Profile & Business Anatomy
**What does the company do?**
${(analysis.section1?.whatDoesCompanyDo || []).map((b) => `- ${b}`).join('\n')}

**Operating Sectors (${analysis.section1?.numberOfSectorsOperated || 0})**: ${(analysis.section1?.sectorsList || []).join(', ')}

**Primary Revenue Engines:**
${(analysis.section1?.revenueSources || []).map((s) => `- ${s}`).join('\n')}

**Revenue Mix (%):**
${(analysis.section1?.revenueMix || []).map((r) => `- ${r.segment}: ${r.percentage}% (${r.description || ''})`).join('\n')}

**Customer Mix:**
${(analysis.section1?.customerMix || []).map((c) => `- ${c.category}: ${c.share || ''} - ${c.description}`).join('\n')}

**Geography Mix:**
${(analysis.section1?.geographyMix || []).map((g) => `- ${g.region}: ${g.percentage}% - ${g.description || ''}`).join('\n')}

**Market Share & Industry Dominance:**
${(analysis.section1?.marketShare || []).map((m) => `- ${m}`).join('\n')}

---

### SECTION 2: Financial Performance & Financial Health Overview
- **Latest Revenue**: ${revLatest} (${revGrowth})
- **EBITDA Margin**: ${ebitdaMargin}
- **Net Profit (PAT)**: ${patLatest} (${patGrowth})
- **ROCE / ROE**: ${roce} / ${roe}
- **Debt-to-Equity**: ${debtToEquity}
- **P/E & P/B**: ${peFormatted} / ${pbFormatted}

**Financial Health:**
${(analysis.section2?.financialHealthBullets || []).map((b) => `- ${b}`).join('\n')}

**Balance Sheet Strength:**
${(analysis.section2?.balanceSheetStrength || []).map((b) => `- ${b}`).join('\n')}

**Quarterly Trajectory:**
${(analysis.section2?.quarterlyHighlights || []).map((b) => `- ${b}`).join('\n')}

---

### SECTION 3: Management Discussion & Future Outlook
**Management Vision:**
${(analysis.section3?.managementVision || []).map((b) => `- ${b}`).join('\n')}

**Growth Guidance:**
${(analysis.section3?.growthGuidance || []).map((b) => `- ${b}`).join('\n')}

**Capex & Capacity Expansion:**
${(analysis.section3?.capexAndExpansionPlans || []).map((b) => `- ${b}`).join('\n')}

**Strategic Pivots:**
${(analysis.section3?.strategicPivots || []).map((b) => `- ${b}`).join('\n')}

---

### SECTION 4: Top Strengths & Moats
${(analysis.section4?.strengths || [])
  .map(
    (s, i) =>
      `**${i + 1}. ${s.title}** [${s.moatType || 'Moat'}]\n${(s.bulletPoints || []).map((b) => `  - ${b}`).join('\n')}`
  )
  .join('\n\n')}

---

### SECTION 5: Top Weaknesses & Vulnerabilities
${(analysis.section5?.weaknesses || [])
  .map(
    (w, i) =>
      `**${i + 1}. ${w.title}** [${w.riskCategory || 'Risk'}]\n${(w.bulletPoints || []).map((b) => `  - ${b}`).join('\n')}`
  )
  .join('\n\n')}

---

### SECTION 6: Competitive Rivalry & Peer Benchmarking
**Direct Listed Peers:**
${(analysis.section6?.directPeersNSEBSE || [])
  .map(
    (p) =>
      `- **${p.peerName}** (${p.peerTicker}) - ${p.marketPosition}. Key Diff: ${p.keyDifference}`
  )
  .join('\n')}

**Rivalry Dynamics:**
${(analysis.section6?.rivalryDynamics || []).map((b) => `- ${b}`).join('\n')}

**Pricing Power:**
${(analysis.section6?.pricingPowerAndMoatAssessment || []).map((b) => `- ${b}`).join('\n')}

---

### SECTION 7: Sector Correlation, Macro Headwinds & Tailwinds
**Sector Correlation (<60 words):**
${analysis.section7?.sectorCorrelationAndExternalDependencies || ''}

**Macro Headwinds:**
${(analysis.section7?.macroHeadwinds || []).map((b) => `- ${b}`).join('\n')}

**Macro Tailwinds:**
${(analysis.section7?.macroTailwinds || []).map((b) => `- ${b}`).join('\n')}

---

### SECTION 8: Real-World Implementation & Consumer Touchpoints Case (<100 words)
"${analysis.section8?.realWorldCaseNarrative || ''}"

**Relatable Touchpoints:**
${(analysis.section8?.relatableTouchpoints || [])
  .map((t) => `- **${t.brandOrDivision}** (${t.actionOrProduct}): ${t.dailyLifeContext}`)
  .join('\n')}

---
*Generated via Financialist - Indian Equities Intelligence Engine.*
`;
}

export function exportAnalysisAsPdf(analysis: CompanyAnalysis) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  const maxLineWidth = pageWidth - margin * 2;
  let yPos = 42;

  const checkPageBreak = (neededHeight: number = 32) => {
    if (yPos + neededHeight > doc.internal.pageSize.getHeight() - 42) {
      doc.addPage();
      yPos = 42;
    }
  };

  // Editorial Charcoal & Warm Paper Masthead (no garish slate-900 banner)
  doc.setTextColor(17, 17, 19); // #111113
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('FINANCIALIST EQUITY RESEARCH BRIEF', margin, yPos);

  yPos += 16;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 75, 82); // #4B4B52
  doc.text(
    `${analysis.companyName} (${analysis.tickerSymbol} · ${analysis.exchange})`,
    margin,
    yPos
  );

  yPos += 10;
  doc.setDrawColor(212, 212, 216);
  doc.setLineWidth(0.75);
  doc.line(margin, yPos, pageWidth - margin, yPos);

  yPos += 14;

  // Warm Paper Metadata Strip
  doc.setFillColor(247, 247, 245); // #F7F7F5
  doc.setDrawColor(228, 228, 231);
  doc.rect(margin, yPos, maxLineWidth, 42, 'FD');
  doc.setTextColor(17, 17, 19);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Sector: ${normalizeMetricText(analysis.sector)}  |  Industry: ${normalizeMetricText(analysis.industry)}`,
    margin + 10,
    yPos + 16
  );
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 75, 82);
  doc.text(
    `Market Cap: ${normalizeMetricText(analysis.marketCapCategory)}  |  Price: ${normalizeMetricText(analysis.currentPriceApprox)}  |  Date: ${normalizeMetricText(analysis.lastUpdated)}`,
    margin + 10,
    yPos + 31
  );

  yPos += 60;

  const addSectionHeader = (secNum: string, title: string) => {
    checkPageBreak(36);
    doc.setFillColor(15, 118, 110); // #0F766E Teal-700 editorial accent rule
    doc.rect(margin, yPos, 3, 14, 'F');
    doc.setTextColor(17, 17, 19);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`${secNum}. ${title}`, margin + 10, yPos + 11);
    yPos += 22;
  };

  const addBullet = (text: string, indent: number = 0) => {
    checkPageBreak(20);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(45, 45, 50);
    const lines = doc.splitTextToSize(`• ${text}`, maxLineWidth - indent);
    doc.text(lines, margin + indent, yPos);
    yPos += lines.length * 12 + 4;
  };

  const km = analysis.section2?.keyMetrics;
  const revLatest = normalizeMetricText(km?.revenueLatest);
  const revGrowth = normalizeMetricText(km?.revenueGrowthYoY);
  const patLatest = normalizeMetricText(km?.netProfitPAT);
  const patGrowth = normalizeMetricText(km?.patGrowthYoY);
  const ebitdaMargin = normalizeMetricText(km?.ebitdaMargin);
  const roce = normalizeMetricText(km?.roce);
  const roe = normalizeMetricText(km?.roe);
  const debtToEquity = normalizeMetricText(km?.debtToEquity);
  const peFormatted = formatSafeMultiple(km?.peRatio);
  const pbFormatted = formatSafeMultiple(km?.pbRatio);

  // Section 1
  addSectionHeader('1', 'Company Profile & Business Anatomy');
  (analysis.section1?.whatDoesCompanyDo || []).forEach((b) => addBullet(b));
  addBullet(`Operating Sectors: ${(analysis.section1?.sectorsList || []).join(', ')}`);
  addBullet(
    `Revenue Mix: ${(analysis.section1?.revenueMix || [])
      .map((r) => `${r.segment} (${r.percentage}%)`)
      .join(', ')}`
  );
  (analysis.section1?.marketShare || []).forEach((m) => addBullet(`Market Share: ${m}`));

  // Section 2
  yPos += 8;
  addSectionHeader('2', 'Financial Performance & Health Overview');
  addBullet(
    `Revenue: ${revLatest} (${revGrowth})  |  PAT: ${patLatest} (${patGrowth})`
  );
  addBullet(
    `EBITDA Margin: ${ebitdaMargin}  |  ROCE: ${roce}  |  ROE: ${roe}`
  );
  addBullet(`Debt/Equity: ${debtToEquity}  |  P/E: ${peFormatted}  |  P/B: ${pbFormatted}`);
  (analysis.section2?.financialHealthBullets || []).forEach((b) => addBullet(b));

  // Section 3
  yPos += 8;
  addSectionHeader('3', 'Management Discussion & Future Outlook');
  (analysis.section3?.managementVision || []).forEach((b) => addBullet(`Vision: ${b}`));
  (analysis.section3?.growthGuidance || []).forEach((b) => addBullet(`Guidance: ${b}`));
  (analysis.section3?.capexAndExpansionPlans || []).forEach((b) => addBullet(`Capex: ${b}`));

  // Section 4
  yPos += 8;
  addSectionHeader('4', 'Top Strengths & Competitive Moats');
  (analysis.section4?.strengths || []).forEach((s) => {
    addBullet(`${s.title} (${s.moatType || 'Moat'})`);
    (s.bulletPoints || []).forEach((b) => addBullet(b, 14));
  });

  // Section 5
  yPos += 8;
  addSectionHeader('5', 'Top Weaknesses & Vulnerabilities');
  (analysis.section5?.weaknesses || []).forEach((w) => {
    addBullet(`${w.title} (${w.riskCategory || 'Risk'})`);
    (w.bulletPoints || []).forEach((b) => addBullet(b, 14));
  });

  // Section 6
  yPos += 8;
  addSectionHeader('6', 'Competitive Rivalry & Peers');
  (analysis.section6?.directPeersNSEBSE || []).forEach((p) =>
    addBullet(`${p.peerName} (${p.peerTicker}) - ${p.marketPosition}: ${p.keyDifference}`)
  );

  // Section 7
  yPos += 8;
  addSectionHeader('7', 'Sector Correlation & Macro Factors');
  addBullet(`Correlation: ${analysis.section7?.sectorCorrelationAndExternalDependencies || ''}`);
  (analysis.section7?.macroHeadwinds || []).forEach((h) => addBullet(`Headwind: ${h}`));
  (analysis.section7?.macroTailwinds || []).forEach((t) => addBullet(`Tailwind: ${t}`));

  // Section 8
  yPos += 8;
  addSectionHeader('8', 'Real-World Implementation Case');
  addBullet(`Touchpoint Summary: ${analysis.section8?.realWorldCaseNarrative || ''}`);

  // Save File
  doc.save(`Financialist_${analysis.tickerSymbol}_Research_Report.pdf`);
}
