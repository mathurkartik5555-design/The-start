import { CompanyAnalysis } from '@/lib/types';
import jsPDF from 'jspdf';

export function exportAnalysisAsMarkdown(analysis: CompanyAnalysis): string {
  return `# FINANCIALIST EQUITY RESEARCH REPORT
## ${analysis.companyName} (${analysis.tickerSymbol} - ${analysis.exchange})
- **Sector**: ${analysis.sector} | **Industry**: ${analysis.industry}
- **Market Cap**: ${analysis.marketCapCategory} | **Price**: ${analysis.currentPriceApprox || 'N/A'}
- **Report Date**: ${analysis.lastUpdated} | **Grounded**: ${analysis.searchGroundedDate}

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
- **Latest Revenue**: ${analysis.section2?.keyMetrics?.revenueLatest || '—'} (${analysis.section2?.keyMetrics?.revenueGrowthYoY || '—'})
- **EBITDA Margin**: ${analysis.section2?.keyMetrics?.ebitdaMargin || '—'}
- **Net Profit (PAT)**: ${analysis.section2?.keyMetrics?.netProfitPAT || '—'} (${analysis.section2?.keyMetrics?.patGrowthYoY || '—'})
- **ROCE / ROE**: ${analysis.section2?.keyMetrics?.roce || '—'} / ${analysis.section2?.keyMetrics?.roe || '—'}
- **Debt-to-Equity**: ${analysis.section2?.keyMetrics?.debtToEquity || '—'}
- **P/E & P/B**: ${analysis.section2?.keyMetrics?.peRatio || '—'}x / ${analysis.section2?.keyMetrics?.pbRatio || '—'}x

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
  const margin = 40;
  const maxLineWidth = pageWidth - margin * 2;
  let yPos = 40;

  const checkPageBreak = (neededHeight: number = 30) => {
    if (yPos + neededHeight > doc.internal.pageSize.getHeight() - 40) {
      doc.addPage();
      yPos = 40;
    }
  };

  // Header Banner
  doc.setFillColor(15, 23, 42); // Slate-900
  doc.rect(0, 0, pageWidth, 75, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('FINANCIALIST RESEARCH REPORT', margin, 35);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text(
    `NSE/BSE Listed Indian Equities Analysis • ${analysis.companyName} (${analysis.tickerSymbol})`,
    margin,
    55
  );

  yPos = 95;

  // Metadata block
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, yPos, maxLineWidth, 45, 'F');
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(`Sector: ${analysis.sector} | Industry: ${analysis.industry}`, margin + 10, yPos + 18);
  doc.text(
    `Market Cap: ${analysis.marketCapCategory} | Approx Price: ${analysis.currentPriceApprox || 'N/A'} | Date: ${analysis.lastUpdated}`,
    margin + 10,
    yPos + 34
  );

  yPos += 60;

  const addSectionHeader = (secNum: string, title: string) => {
    checkPageBreak(35);
    doc.setFillColor(16, 185, 129); // emerald
    doc.rect(margin, yPos, 4, 16, 'F');
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text(`SECTION ${secNum}: ${title}`, margin + 12, yPos + 12);
    yPos += 24;
  };

  const addBullet = (text: string, indent: number = 0) => {
    checkPageBreak(20);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(`• ${text}`, maxLineWidth - indent);
    doc.text(lines, margin + indent, yPos);
    yPos += lines.length * 12 + 4;
  };

  // Section 1
  addSectionHeader('1', 'Company Profile & Business Anatomy');
  (analysis.section1?.whatDoesCompanyDo || []).forEach((b) => addBullet(b));
  addBullet(`Operating Sectors: ${(analysis.section1?.sectorsList || []).join(', ')}`);
  addBullet(`Revenue Mix: ${(analysis.section1?.revenueMix || []).map((r) => `${r.segment} (${r.percentage}%)`).join(', ')}`);
  (analysis.section1?.marketShare || []).forEach((m) => addBullet(`Market Share: ${m}`));

  // Section 2
  yPos += 10;
  addSectionHeader('2', 'Financial Performance & Health Overview');
  addBullet(
    `Revenue: ${analysis.section2?.keyMetrics?.revenueLatest || '—'} (${analysis.section2?.keyMetrics?.revenueGrowthYoY || '—'}) | PAT: ${analysis.section2?.keyMetrics?.netProfitPAT || '—'} (${analysis.section2?.keyMetrics?.patGrowthYoY || '—'})`
  );
  addBullet(
    `EBITDA Margin: ${analysis.section2?.keyMetrics?.ebitdaMargin || '—'} | ROCE: ${analysis.section2?.keyMetrics?.roce || '—'} | ROE: ${analysis.section2?.keyMetrics?.roe || '—'}`
  );
  addBullet(`Debt/Equity: ${analysis.section2?.keyMetrics?.debtToEquity || '—'} | P/E: ${analysis.section2?.keyMetrics?.peRatio || '—'}x`);
  (analysis.section2?.financialHealthBullets || []).forEach((b) => addBullet(b));

  // Section 3
  yPos += 10;
  addSectionHeader('3', 'Management Discussion & Future Outlook');
  (analysis.section3?.managementVision || []).forEach((b) => addBullet(`Vision: ${b}`));
  (analysis.section3?.growthGuidance || []).forEach((b) => addBullet(`Guidance: ${b}`));
  (analysis.section3?.capexAndExpansionPlans || []).forEach((b) => addBullet(`Capex: ${b}`));

  // Section 4
  yPos += 10;
  addSectionHeader('4', 'Top 3-4 Strengths & Moats');
  (analysis.section4?.strengths || []).forEach((s) => {
    addBullet(`${s.title} (${s.moatType || 'Moat'})`);
    (s.bulletPoints || []).forEach((b) => addBullet(b, 15));
  });

  // Section 5
  yPos += 10;
  addSectionHeader('5', 'Top 3-4 Weaknesses & Vulnerabilities');
  (analysis.section5?.weaknesses || []).forEach((w) => {
    addBullet(`${w.title} (${w.riskCategory || 'Risk'})`);
    (w.bulletPoints || []).forEach((b) => addBullet(b, 15));
  });

  // Section 6
  yPos += 10;
  addSectionHeader('6', 'Competitive Rivalry & Peers');
  (analysis.section6?.directPeersNSEBSE || []).forEach((p) =>
    addBullet(`${p.peerName} (${p.peerTicker}) - ${p.marketPosition}: ${p.keyDifference}`)
  );

  // Section 7
  yPos += 10;
  addSectionHeader('7', 'Sector Correlation & Macro (<60 words)');
  addBullet(`Correlation: ${analysis.section7?.sectorCorrelationAndExternalDependencies || ''}`);
  (analysis.section7?.macroHeadwinds || []).forEach((h) => addBullet(`Headwind: ${h}`));
  (analysis.section7?.macroTailwinds || []).forEach((t) => addBullet(`Tailwind: ${t}`));

  // Section 8
  yPos += 10;
  addSectionHeader('8', 'Real-World Implementation Case (<100 words)');
  addBullet(`Everyday Touchpoint Story: ${analysis.section8?.realWorldCaseNarrative || ''}`);

  // Save File
  doc.save(`Financialist_${analysis.tickerSymbol}_8_Section_Report.pdf`);
}
