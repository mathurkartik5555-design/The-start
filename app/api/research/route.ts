import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

interface ResearchRequestBody {
  query: string;
  format?: 'json' | 'markdown' | 'both';
  offline?: boolean;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ResearchRequestBody;
    const query = body?.query?.trim();

    if (!query) {
      return NextResponse.json(
        { success: false, error: "Missing required 'query' parameter" },
        { status: 400 }
      );
    }

    const format = body.format || 'both';
    const offline = body.offline || false;

    // Create a temporary directory for output artifacts
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fin-research-'));

    const args = [
      '-m',
      'backend.services.research.cli',
      '--ticker',
      query,
      '--format',
      format === 'json' || format === 'markdown' ? 'both' : 'both',
      '--output-dir',
      tempDir,
    ];

    if (offline) {
      args.push('--offline');
    }

    // Spawn Python research pipeline CLI
    const exitCode = await new Promise<number>((resolve) => {
      const proc = spawn('python', args, {
        cwd: process.cwd(),
        env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      });

      let stderrOutput = '';
      proc.stderr.on('data', (chunk) => {
        stderrOutput += chunk.toString();
      });

      proc.on('close', (code) => {
        if (code !== 0 && stderrOutput) {
          console.error('[API /api/research] Python error:', stderrOutput);
        }
        resolve(code ?? 1);
      });

      proc.on('error', (err) => {
        console.error('[API /api/research] Failed to spawn python:', err);
        resolve(1);
      });
    });

    if (exitCode !== 0) {
      // Clean up temp dir
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch {}

      return NextResponse.json(
        {
          success: false,
          error: `Research pipeline failed for symbol '${query}'. Verify equity exists on NSE/BSE.`,
        },
        { status: 404 }
      );
    }

    // Read generated output artifacts
    const files = fs.readdirSync(tempDir);
    const jsonFile = files.find((f) => f.endsWith('_research_report.json'));
    const mdFile = files.find((f) => f.endsWith('_research_report.md'));

    let reportData = null;
    let markdownContent = '';

    if (jsonFile) {
      const rawJson = fs.readFileSync(path.join(tempDir, jsonFile), 'utf-8');
      try {
        reportData = JSON.parse(rawJson);
      } catch (e) {
        console.error('Failed to parse report JSON:', e);
      }
    }

    if (mdFile) {
      markdownContent = fs.readFileSync(path.join(tempDir, mdFile), 'utf-8');
    }

    // Clean up temp dir
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}

    return NextResponse.json({
      success: true,
      data: reportData,
      markdown: markdownContent,
    });
  } catch (err: any) {
    console.error('[API /api/research] Unhandled error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Internal research pipeline error' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get('query')?.trim() || searchParams.get('ticker')?.trim();

  if (!query) {
    return NextResponse.json(
      { success: false, error: "Missing required 'query' or 'ticker' parameter" },
      { status: 400 }
    );
  }

  const offline = searchParams.get('offline') === 'true';

  // Delegate to POST handler
  const dummyReq = new NextRequest(req.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, offline }),
  });

  return POST(dummyReq);
}