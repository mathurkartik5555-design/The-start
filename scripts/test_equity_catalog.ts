import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'bun:test';
import { NextRequest } from 'next/server';
import {
  _resetCatalogMemoryCacheForTests,
  clampSearchLimit,
  getEquityCatalogSize,
  mergeNseAndBseCatalogs,
  parseNseEquityCsv,
  rankCatalogItems,
  resolveEquityFromCatalog,
  searchEquities,
  type BseRawRow,
  type EquitySearchItem,
  type NseRawRow,
} from '../lib/equity-catalog';
import { GET } from '../app/api/stocks/search/route';

describe('equity-catalog empty queries & limit clamping', () => {
  test('empty and whitespace queries return [] with source empty and zero static presets', async () => {
    for (const q of ['', '   ', '\t\n']) {
      const res = await searchEquities(q);
      assert.strictEqual(res.items.length, 0);
      assert.strictEqual(res.source, 'empty');
      assert.strictEqual(typeof res.totalCatalogSize, 'number');
    }
  });

  test('clampSearchLimit enforces default 15 and bounds [1, 50]', () => {
    assert.strictEqual(clampSearchLimit(undefined), 15);
    assert.strictEqual(clampSearchLimit(NaN), 15);
    assert.strictEqual(clampSearchLimit(0), 15);
    assert.strictEqual(clampSearchLimit(-5), 15);
    assert.strictEqual(clampSearchLimit(5), 5);
    assert.strictEqual(clampSearchLimit(5.9), 5);
    assert.strictEqual(clampSearchLimit(200), 50);
  });
});

describe('parseNseEquityCsv & mergeNseAndBseCatalogs', () => {
  test('parses headers with leading spaces, quoted commas, and skips disclaimer footers', () => {
    const sampleCsv = [
      'SYMBOL,NAME OF COMPANY, SERIES, DATE OF LISTING, PAID UP VALUE, MARKET LOT, ISIN NUMBER, FACE VALUE',
      'CUPID,Cupid Limited,EQ,16-SEP-2016,1,1,INE509F01029,1',
      'FOO,"Foo, India Limited",EQ,01-JAN-2020,10,1,INE000A01011,10',
      '',
      '**This file is updated at 10:30 am everyday.',
      'BADISIN,Broken ISIN Corp,EQ,01-JAN-2020,10,1,NA,10',
    ].join('\r\n');

    const rows = parseNseEquityCsv(sampleCsv);
    assert.strictEqual(rows.length, 2);
    assert.deepStrictEqual(rows[0], {
      symbol: 'CUPID',
      name: 'Cupid Limited',
      series: 'EQ',
      isin: 'INE509F01029',
    });
    assert.deepStrictEqual(rows[1], {
      symbol: 'FOO',
      name: 'Foo, India Limited',
      series: 'EQ',
      isin: 'INE000A01011',
    });
  });

  test('merges NSE + BSE by ISIN, preserves NSE-only, BSE-only, and missing-ISIN active BSE rows', () => {
    const nseRows: NseRawRow[] = [
      { symbol: 'CUPID', name: 'Cupid Limited', series: 'EQ', isin: 'INE509F01029' },
      { symbol: 'NSEONLY', name: 'NSE Only Co Ltd', series: 'EQ', isin: 'INE111A01011' },
    ];
    const bseRows: BseRawRow[] = [
      {
        SCRIP_CD: '530843',
        Scrip_Name: 'Cupid Ltd',
        Status: 'Active',
        ISIN_NUMBER: 'INE509F01029',
        scrip_id: 'CUPID',
        Mktcap: '48656.55',
      },
      {
        SCRIP_CD: '512361',
        Scrip_Name: 'Cupid Breweries And Distilleries Ltd',
        Status: 'Active',
        ISIN_NUMBER: 'INE108G01010',
        scrip_id: 'CUPIDALBV',
        Mktcap: '201.96',
      },
      {
        SCRIP_CD: '504671',
        Scrip_Name: 'Chase Bright Steel Ltd',
        Status: 'Active',
        ISIN_NUMBER: 'NA',
        scrip_id: 'CHASBRT',
        Mktcap: '4.27',
      },
      {
        SCRIP_CD: '599999',
        Scrip_Name: 'Delisted Legacy Co',
        Status: 'Delisted',
        ISIN_NUMBER: 'INE999A01011',
        scrip_id: 'DELISTED',
        Mktcap: '0',
      },
    ];

    const merged = mergeNseAndBseCatalogs(nseRows, bseRows);
    assert.strictEqual(merged.length, 4);

    const cupid = merged.find((i) => i.symbol === 'CUPID');
    assert.ok(cupid);
    assert.strictEqual(cupid.exchange, 'NSE/BSE');
    assert.strictEqual(cupid.nseSymbol, 'CUPID');
    assert.strictEqual(cupid.bseScripCode, '530843');
    assert.strictEqual(cupid.bseScripId, 'CUPID');
    assert.strictEqual(cupid.marketCapCr, 48656.55);

    const nseOnly = merged.find((i) => i.symbol === 'NSEONLY');
    assert.ok(nseOnly);
    assert.strictEqual(nseOnly.exchange, 'NSE');
    assert.strictEqual(nseOnly.bseScripCode, null);

    const bseOnly = merged.find((i) => i.bseScripCode === '512361');
    assert.ok(bseOnly);
    assert.strictEqual(bseOnly.exchange, 'BSE');
    assert.strictEqual(bseOnly.symbol, 'CUPIDALBV');
    assert.strictEqual(bseOnly.bseScripId, 'CUPIDALBV');

    const noIsinActive = merged.find((i) => i.bseScripCode === '504671');
    assert.ok(noIsinActive);
    assert.strictEqual(noIsinActive.isin, null);
    assert.strictEqual(noIsinActive.symbol, 'CHASBRT');

    assert.strictEqual(
      merged.find((i) => i.bseScripCode === '599999'),
      undefined
    );

    const numericCodeMerged = mergeNseAndBseCatalogs([], [
      {
        SCRIP_CD: 512361,
        Scrip_Name: 'Numeric Code Corp Ltd',
        Status: 'Active',
        ISIN_NUMBER: 'INE888A01011',
        scrip_id: 'NUMCORP',
        Mktcap: 150.5,
      },
    ]);
    assert.strictEqual(numericCodeMerged.length, 1);
    assert.strictEqual(numericCodeMerged[0]?.bseScripCode, '512361');
    assert.strictEqual(numericCodeMerged[0]?.marketCapCr, 150.5);
  });
});

describe('rankCatalogItems priority, tie-breakers & 1-char filtering', () => {
  const sampleCatalog: EquitySearchItem[] = [
    {
      symbol: 'CUPIDALBV',
      name: 'Cupid Breweries And Distilleries Ltd',
      nseSymbol: null,
      bseScripCode: '512361',
      bseScripId: 'CUPIDALBV',
      isin: 'INE108G01010',
      exchange: 'BSE',
      sector: null,
      industry: null,
      marketCapCr: 201.96,
      screenerUrl: null,
    },
    {
      symbol: 'CUPID',
      name: 'Cupid Limited',
      nseSymbol: 'CUPID',
      bseScripCode: '530843',
      bseScripId: 'CUPID',
      isin: 'INE509F01029',
      exchange: 'NSE/BSE',
      sector: null,
      industry: null,
      marketCapCr: 48656.55,
      screenerUrl: null,
    },
    {
      symbol: 'RELIANCE',
      name: 'Reliance Industries Limited',
      nseSymbol: 'RELIANCE',
      bseScripCode: '500325',
      bseScripId: 'RELIANCE',
      isin: 'INE002A01018',
      exchange: 'NSE/BSE',
      sector: null,
      industry: null,
      marketCapCr: 1830275,
      screenerUrl: null,
    },
    {
      symbol: 'ANDHRAPET',
      name: 'Andhra Petrochemicals Ltd',
      nseSymbol: null,
      bseScripCode: '500012',
      bseScripId: 'ANDHRAPET',
      isin: 'INE714B01016',
      exchange: 'BSE',
      sector: null,
      industry: null,
      marketCapCr: 327.65,
      screenerUrl: null,
    },
    {
      symbol: 'XCUPIDX',
      name: 'Midword Substring Test Ltd',
      nseSymbol: 'XCUPIDX',
      bseScripCode: null,
      bseScripId: null,
      isin: 'INE000X01019',
      exchange: 'NSE',
      sector: null,
      industry: null,
      marketCapCr: 100,
      screenerUrl: null,
    },
  ];

  test('ranks exact symbol > symbol prefix > symbol substring and matches 6-digit BSE code', () => {
    const bySym = rankCatalogItems(sampleCatalog, 'CUPID', 10);
    assert.strictEqual(bySym[0].symbol, 'CUPID');
    assert.strictEqual(bySym[1].symbol, 'CUPIDALBV');
    assert.strictEqual(bySym[2].symbol, 'XCUPIDX');

    const byCode = rankCatalogItems(sampleCatalog, '512361', 10);
    assert.strictEqual(byCode.length, 1);
    assert.strictEqual(byCode[0].symbol, 'CUPIDALBV');

    const byWords = rankCatalogItems(sampleCatalog, 'andhra petro', 10);
    assert.strictEqual(byWords.length, 1);
    assert.strictEqual(byWords[0].symbol, 'ANDHRAPET');
  });

  test('1-char query restricts to exact and prefix tiers only', () => {
    const res = rankCatalogItems(sampleCatalog, 'C', 10);
    const symbols = res.map((r) => r.symbol);
    assert.ok(symbols.includes('CUPID'));
    assert.ok(symbols.includes('CUPIDALBV'));
    assert.ok(!symbols.includes('ANDHRAPET'));
    assert.ok(!symbols.includes('RELIANCE'));
  });

  test('corporate suffix normalization ranks Ltd/Limited equivalents and handles "Limited" query', () => {
    const cupidLtd = rankCatalogItems(sampleCatalog, 'Cupid Ltd', 10);
    assert.strictEqual(cupidLtd[0]?.symbol, 'CUPID');

    const relCatalog: EquitySearchItem[] = [
      {
        symbol: 'RELIANCEP1',
        name: 'Reliance Industries Ltd Partly Paidup',
        nseSymbol: 'RELIANCEP1',
        bseScripCode: null,
        bseScripId: null,
        isin: 'IN9002A01024',
        exchange: 'NSE',
        sector: null,
        industry: null,
        marketCapCr: null,
        screenerUrl: null,
      },
      ...sampleCatalog,
    ];
    const relLtd = rankCatalogItems(relCatalog, 'Reliance Industries Ltd', 10);
    assert.strictEqual(relLtd[0]?.symbol, 'RELIANCE');

    const andhraLimited = rankCatalogItems(sampleCatalog, 'Andhra Petrochemicals Limited', 10);
    assert.strictEqual(andhraLimited[0]?.symbol, 'ANDHRAPET');

    const onlyLimited = rankCatalogItems(sampleCatalog, 'Limited', 10);
    assert.ok(onlyLimited.length > 0);
    assert.ok(onlyLimited.some((i) => i.symbol === 'CUPID'));

    // Exact unstripped match remains ahead of stripped suffix match when names otherwise collide
    const exactCollisionCatalog: EquitySearchItem[] = [
      {
        symbol: 'ACMELTD',
        name: 'Acme India Ltd',
        nseSymbol: 'ACMELTD',
        bseScripCode: null,
        bseScripId: null,
        isin: null,
        exchange: 'NSE',
        sector: null,
        industry: null,
        marketCapCr: 100,
        screenerUrl: null,
      },
      {
        symbol: 'ACMELIMITED',
        name: 'Acme India Limited',
        nseSymbol: 'ACMELIMITED',
        bseScripCode: null,
        bseScripId: null,
        isin: null,
        exchange: 'NSE',
        sector: null,
        industry: null,
        marketCapCr: 100,
        screenerUrl: null,
      },
    ];
    const preferUnstripped = rankCatalogItems(exactCollisionCatalog, 'Acme India Ltd', 10);
    assert.strictEqual(preferUnstripped[0]?.symbol, 'ACMELTD');
  });

  test('punctuation-only and stripped suffix/prefix queries return []', () => {
    for (const q of ['.NS', '.BO', 'NSE:', 'BSE:', '.*', '---']) {
      assert.deepStrictEqual(rankCatalogItems(sampleCatalog, q, 10), []);
    }
  });
});

describe('disk cache path override & isolation', () => {
  test('reads fresh catalog from EQUITY_CATALOG_CACHE_PATH without network fetch', async () => {
    const prevCachePath = process.env.EQUITY_CATALOG_CACHE_PATH;
    const tempCachePath = path.join(
      os.tmpdir(),
      `financialist-test-catalog-${process.pid}-${Date.now()}.json`
    );

    const fixtureItems: EquitySearchItem[] = [
      {
        symbol: 'TESTMICRO',
        name: 'Test Microcap Industries Ltd',
        nseSymbol: 'TESTMICRO',
        bseScripCode: '590001',
        bseScripId: 'TESTMICRO',
        isin: 'INE999Z01010',
        exchange: 'NSE/BSE',
        sector: null,
        industry: null,
        marketCapCr: 42.5,
        screenerUrl: null,
      },
    ];

    try {
      await fs.promises.writeFile(
        tempCachePath,
        JSON.stringify({
          version: 1,
          fetchedAt: Date.now(),
          expiresAt: Date.now() + 60_000,
          partial: false,
          items: fixtureItems,
        }),
        'utf8'
      );

      process.env.EQUITY_CATALOG_CACHE_PATH = tempCachePath;
      _resetCatalogMemoryCacheForTests();

      const res = await searchEquities('TESTMICRO', 5);
      assert.strictEqual(res.totalCatalogSize, 1);
      assert.strictEqual(getEquityCatalogSize(), 1);
      assert.strictEqual(res.items[0]?.symbol, 'TESTMICRO');
    } finally {
      _resetCatalogMemoryCacheForTests();
      if (prevCachePath === undefined) {
        delete process.env.EQUITY_CATALOG_CACHE_PATH;
      } else {
        process.env.EQUITY_CATALOG_CACHE_PATH = prevCachePath;
      }
      await fs.promises.unlink(tempCachePath).catch(() => {});
    }
  });

  test('recovers cleanly from malformed disk cache entries ([null] and [{}]) without TypeError', async () => {
    const prevCachePath = process.env.EQUITY_CATALOG_CACHE_PATH;
    const tempCachePath = path.join(
      os.tmpdir(),
      `financialist-malformed-cache-${process.pid}-${Date.now()}.json`
    );

    try {
      for (const badItems of [[null], [{}], [{ symbol: '', name: 'Invalid' }]]) {
        await fs.promises.writeFile(
          tempCachePath,
          JSON.stringify({
            version: 1,
            fetchedAt: Date.now(),
            expiresAt: Date.now() + 60_000,
            partial: false,
            items: badItems,
          }),
          'utf8'
        );

        process.env.EQUITY_CATALOG_CACHE_PATH = tempCachePath;
        _resetCatalogMemoryCacheForTests();

        const res = await searchEquities('CUPID', 5);
        assert.ok(res.totalCatalogSize > 5000);
        assert.ok(res.items.some((i) => i.nseSymbol === 'CUPID'));
      }
    } finally {
      _resetCatalogMemoryCacheForTests();
      if (prevCachePath === undefined) {
        delete process.env.EQUITY_CATALOG_CACHE_PATH;
      } else {
        process.env.EQUITY_CATALOG_CACHE_PATH = prevCachePath;
      }
      await fs.promises.unlink(tempCachePath).catch(() => {});
    }
  }, { timeout: 35_000 });

  test('augmentWithLiveSearch retains catalog matches pulled via Screener/Yahoo even when local score is 0', async () => {
    const prevCachePath = process.env.EQUITY_CATALOG_CACHE_PATH;
    const tempCachePath = path.join(
      os.tmpdir(),
      `financialist-live-catalog-retain-${process.pid}-${Date.now()}.json`
    );
    const originalFetch = globalThis.fetch;

    const fixtureItems: EquitySearchItem[] = [
      {
        symbol: 'ZYDUSLIFE',
        name: 'Zydus Lifesciences Limited',
        nseSymbol: 'ZYDUSLIFE',
        bseScripCode: '532321',
        bseScripId: 'ZYDUSLIFE',
        isin: 'INE010B01027',
        exchange: 'NSE/BSE',
        sector: null,
        industry: null,
        marketCapCr: 95000,
        screenerUrl: null,
      },
    ];

    try {
      await fs.promises.writeFile(
        tempCachePath,
        JSON.stringify({
          version: 1,
          fetchedAt: Date.now(),
          expiresAt: Date.now() + 60_000,
          partial: false,
          items: fixtureItems,
        }),
        'utf8'
      );
      process.env.EQUITY_CATALOG_CACHE_PATH = tempCachePath;
      _resetCatalogMemoryCacheForTests();

      globalThis.fetch = (async (input: string | URL | Request) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes('screener.in/api/company/search')) {
          return new Response(
            JSON.stringify([
              { id: 1, name: 'Zydus Lifesciences Ltd', url: '/company/ZYDUSLIFE/consolidated/' },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        if (url.includes('query1.finance.yahoo.com')) {
          return new Response(
            JSON.stringify({
              quotes: [
                {
                  symbol: 'SYNTHETICALIAS.NS',
                  shortname: 'Synthetic Alias Co',
                  quoteType: 'EQUITY',
                  exchange: 'NSI',
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        throw new Error(`Unexpected fetch URL in mocked test: ${url}`);
      }) as typeof fetch;

      const res = await searchEquities('Cadila Healthcare', 5);
      assert.strictEqual(res.source, 'catalog+live');
      assert.strictEqual(res.items.length, 2);
      // Catalog-backed match (fallback score 320) ranks ahead of liveSynthesized (300)
      assert.strictEqual(res.items[0]?.symbol, 'ZYDUSLIFE');
      assert.strictEqual(res.items[0]?.screenerUrl, 'https://www.screener.in/company/ZYDUSLIFE/consolidated/');
      assert.strictEqual(res.items[1]?.symbol, 'SYNTHETICALIAS');
    } finally {
      globalThis.fetch = originalFetch;
      _resetCatalogMemoryCacheForTests();
      if (prevCachePath === undefined) {
        delete process.env.EQUITY_CATALOG_CACHE_PATH;
      } else {
        process.env.EQUITY_CATALOG_CACHE_PATH = prevCachePath;
      }
      await fs.promises.unlink(tempCachePath).catch(() => {});
    }
  });
});

describe('live universal NSE/BSE catalog & micro-cap search', () => {
  test(
    'loads > 5000 merged equities and finds arbitrary small-cap / micro-cap stocks',
    async () => {
      _resetCatalogMemoryCacheForTests();

      const cupid = await searchEquities('CUPID', 10);
      assert.ok(
        cupid.totalCatalogSize > 5000,
        `Expected > 5000 catalog size, got ${cupid.totalCatalogSize}`
      );
      assert.ok(cupid.items.some((i) => i.nseSymbol === 'CUPID'));

      const balu = await searchEquities('BALUFORGE', 5);
      assert.strictEqual(balu.items[0]?.nseSymbol, 'BALUFORGE');

      const code512361 = await searchEquities('512361', 5);
      assert.ok(
        code512361.items.some(
          (i) => i.bseScripCode === '512361' || i.bseScripId === 'CUPIDALBV'
        )
      );

      const code500014 = await searchEquities('500014', 5);
      assert.ok(
        code500014.items.some(
          (i) => i.bseScripCode === '500014' || i.bseScripId === 'UTIQUE'
        )
      );

      const utique = await searchEquities('Utique', 5);
      assert.ok(
        utique.items.some(
          (i) => i.bseScripCode === '500014' || i.bseScripId === 'UTIQUE'
        )
      );

      const andhra = await searchEquities('Andhra Petrochemicals', 5);
      assert.ok(
        andhra.items.some(
          (i) => i.bseScripCode === '500012' || i.bseScripId === 'ANDHRAPET'
        )
      );

      const blackbio = await searchEquities('3B BlackBio', 5);
      assert.ok(
        blackbio.items.some(
          (i) => i.symbol === '3BBLACKBIO' || i.bseScripCode === '532067'
        )
      );
    },
    { timeout: 35_000 }
  );

  test(
    'resolveEquityFromCatalog normalizes suffixes, prefixes, comparisons, and unknown tickers',
    async () => {
      const r1 = await resolveEquityFromCatalog('CUPID');
      assert.strictEqual(r1?.nseSymbol, 'CUPID');

      const r2 = await resolveEquityFromCatalog('512361');
      assert.strictEqual(r2?.bseScripCode, '512361');

      const r3 = await resolveEquityFromCatalog('CUPIDALBV.BO');
      assert.strictEqual(r3?.bseScripId, 'CUPIDALBV');

      const r4 = await resolveEquityFromCatalog('NSE:BALUFORGE');
      assert.strictEqual(r4?.nseSymbol, 'BALUFORGE');

      const r5 = await resolveEquityFromCatalog('BSE:500014');
      assert.strictEqual(r5?.bseScripCode, '500014');

      const r6 = await resolveEquityFromCatalog('Cupid Ltd (CUPID)');
      assert.strictEqual(r6?.nseSymbol, 'CUPID');

      const r7 = await resolveEquityFromCatalog('CUPID vs BALUFORGE');
      assert.strictEqual(r7?.nseSymbol, 'CUPID');

      const r8 = await resolveEquityFromCatalog('Cupid CUPID');
      assert.strictEqual(r8?.nseSymbol, 'CUPID');

      const r9 = await resolveEquityFromCatalog('INE509F01029');
      assert.strictEqual(r9?.nseSymbol, 'CUPID');

      const rUnknown = await resolveEquityFromCatalog('INVALID_NONEXISTENT_TICKER_99999');
      assert.strictEqual(rUnknown, null);
    },
    { timeout: 35_000 }
  );

  test(
    'handles corporate suffix equivalence, trailing (India) qualifiers, and punctuation-only queries live',
    async () => {
      const tcs = await searchEquities('Tata Consultancy Services Ltd', 5);
      assert.ok(tcs.items.some((i) => i.nseSymbol === 'TCS'));
      assert.strictEqual((await resolveEquityFromCatalog('Tata Consultancy Services Ltd'))?.nseSymbol, 'TCS');

      const infy = await searchEquities('Infosys Ltd', 5);
      assert.ok(infy.items.some((i) => i.nseSymbol === 'INFY'));
      assert.strictEqual((await resolveEquityFromCatalog('Infosys Ltd'))?.nseSymbol, 'INFY');

      const cupidLtd = await searchEquities('Cupid Ltd', 5);
      assert.strictEqual(cupidLtd.items[0]?.nseSymbol, 'CUPID');
      assert.strictEqual((await resolveEquityFromCatalog('Cupid Ltd'))?.nseSymbol, 'CUPID');

      const relLtd = await searchEquities('Reliance Industries Ltd', 5);
      assert.strictEqual(relLtd.items[0]?.nseSymbol, 'RELIANCE');
      assert.strictEqual((await resolveEquityFromCatalog('Reliance Industries Ltd'))?.nseSymbol, 'RELIANCE');

      const utiqueLimited = await searchEquities('Utique Enterprises Limited', 5);
      assert.ok(utiqueLimited.items.some((i) => i.bseScripCode === '500014' || i.symbol === 'UTIQUE'));

      const andhraLimited = await searchEquities('Andhra Petrochemicals Limited', 5);
      assert.ok(andhraLimited.items.some((i) => i.bseScripCode === '500012' || i.symbol === 'ANDHRAPET'));

      // Trailing parenthesized qualifiers like "(India)" must not fall back to INDIANB
      assert.strictEqual((await resolveEquityFromCatalog('Procter & Gamble Hygiene (India)'))?.nseSymbol, 'PGHH');
      assert.strictEqual((await resolveEquityFromCatalog('Siemens (India)'))?.nseSymbol, 'SIEMENS');
      assert.strictEqual((await resolveEquityFromCatalog('ABB (India)'))?.nseSymbol, 'ABB');
      assert.strictEqual((await resolveEquityFromCatalog('Bosch (India)'))?.nseSymbol, 'BOSCHLTD');
      assert.strictEqual((await resolveEquityFromCatalog('Cummins (India)'))?.nseSymbol, 'CUMMINSIND');

      // Stripped suffix/prefix and punctuation-only queries return [] and null
      for (const badQuery of ['.NS', '.BO', 'NSE:', 'BSE:', '.*']) {
        const res = await searchEquities(badQuery, 5);
        assert.deepStrictEqual(res.items, []);
        assert.strictEqual(await resolveEquityFromCatalog(badQuery), null);
      }
    },
    { timeout: 45_000 }
  );
});

describe('GET /api/stocks/search route handler', () => {
  test(
    'returns empty array on empty q, respects limit, and resolves BSE codes',
    async () => {
      const emptyRes = await GET(
        new NextRequest('http://localhost:3001/api/stocks/search?q=')
      );
      assert.strictEqual(emptyRes.status, 200);
      assert.strictEqual(emptyRes.headers.get('cache-control'), 'no-store, max-age=0');
      const emptyJson = (await emptyRes.json()) as {
        items: EquitySearchItem[];
        source: string;
      };
      assert.deepStrictEqual(emptyJson.items, []);
      assert.strictEqual(emptyJson.source, 'empty');

      const cupidRes = await GET(
        new NextRequest('http://localhost:3001/api/stocks/search?q=CUPID&limit=5')
      );
      assert.strictEqual(cupidRes.status, 200);
      const cupidJson = (await cupidRes.json()) as {
        items: EquitySearchItem[];
        totalCatalogSize: number;
      };
      assert.ok(cupidJson.items.length >= 1 && cupidJson.items.length <= 5);
      assert.ok(cupidJson.items.some((i) => i.nseSymbol === 'CUPID'));
      assert.ok(cupidJson.totalCatalogSize > 5000);

      const bseRes = await GET(
        new NextRequest('http://localhost:3001/api/stocks/search?q=500014')
      );
      assert.strictEqual(bseRes.status, 200);
      const bseJson = (await bseRes.json()) as { items: EquitySearchItem[] };
      assert.ok(bseJson.items.some((i) => i.bseScripCode === '500014'));

      const noneRes = await GET(
        new NextRequest('http://localhost:3001/api/stocks/search?q=ZZZ_NO_SUCH_STOCK_999')
      );
      assert.strictEqual(noneRes.status, 200);
      const noneJson = (await noneRes.json()) as { items: EquitySearchItem[] };
      assert.strictEqual(noneJson.items.length, 0);
    },
    { timeout: 35_000 }
  );
});
