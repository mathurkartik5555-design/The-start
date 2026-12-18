export interface MacroIndicator {
  id: string;
  label: string;
  value: number | null;
  unit: string;
  year: string | null;
  source: string;
}

export interface IndiaMacroSnapshot {
  country: string;
  source: string;
  asOf: string;
  indicators: MacroIndicator[];
  summaryText: string;
}

const INDICATOR_SPECS = [
  { id: 'NY.GDP.MKTP.KD.ZG', label: 'India Real GDP Growth', unit: '%' },
  { id: 'FP.CPI.TOTL.ZG', label: 'India CPI Inflation', unit: '%' },
  { id: 'NE.EXP.GNFS.ZS', label: 'Exports (% of GDP)', unit: '%' },
  { id: 'BX.KLT.DINV.WD.GD.ZS', label: 'FDI Net Inflows (% of GDP)', unit: '%' },
] as const;

const FALLBACK_MACRO: IndiaMacroSnapshot = {
  country: 'India',
  source: 'Fallback Institutional Baseline',
  asOf: new Date().toISOString(),
  indicators: [
    { id: 'NY.GDP.MKTP.KD.ZG', label: 'India Real GDP Growth', value: 6.5, unit: '%', year: '2024', source: 'Baseline' },
    { id: 'FP.CPI.TOTL.ZG', label: 'India CPI Inflation', value: 4.8, unit: '%', year: '2024', source: 'Baseline' },
    { id: 'NE.EXP.GNFS.ZS', label: 'Exports (% of GDP)', value: 21.8, unit: '%', year: '2024', source: 'Baseline' },
    { id: 'BX.KLT.DINV.WD.GD.ZS', label: 'FDI Net Inflows (% of GDP)', value: 1.2, unit: '%', year: '2024', source: 'Baseline' },
  ],
  summaryText:
    'India Macro Context (Baseline): Real GDP Growth ~6.5%, CPI Inflation ~4.8%, Exports ~21.8% of GDP, FDI Net Inflows ~1.2% of GDP.',
};

async function fetchWorldBankIndicator(
  indicatorId: string,
  label: string,
  unit: string,
  timeoutMs: number
): Promise<MacroIndicator | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://api.worldbank.org/v2/country/IND/indicator/${encodeURIComponent(
      indicatorId
    )}?format=json&mrv=3`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const payload = await res.json();
    if (!Array.isArray(payload) || !Array.isArray(payload[1])) return null;

    const latest = payload[1].find(
      (entry: { value?: number | null; date?: string }) =>
        typeof entry?.value === 'number' && Number.isFinite(entry.value)
    );
    if (!latest) return null;

    return {
      id: indicatorId,
      label,
      value: Number(latest.value.toFixed(2)),
      unit,
      year: latest.date ? String(latest.date) : null,
      source: 'World Bank Data360',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchIndiaMacroData(timeoutMs: number = 4500): Promise<IndiaMacroSnapshot> {
  try {
    const results = await Promise.all(
      INDICATOR_SPECS.map((spec) =>
        fetchWorldBankIndicator(spec.id, spec.label, spec.unit, timeoutMs)
      )
    );

    const valid = results.filter((item): item is MacroIndicator => item !== null);
    if (valid.length === 0) {
      return { ...FALLBACK_MACRO, asOf: new Date().toISOString() };
    }

    const summaryParts = valid.map(
      (item) => `${item.label}: ${item.value}${item.unit}${item.year ? ` (${item.year})` : ''}`
    );

    return {
      country: 'India',
      source: 'World Bank Data360',
      asOf: new Date().toISOString(),
      indicators: valid,
      summaryText: `India Live Macro Context (World Bank Data360): ${summaryParts.join(' | ')}.`,
    };
  } catch {
    return { ...FALLBACK_MACRO, asOf: new Date().toISOString() };
  }
}
