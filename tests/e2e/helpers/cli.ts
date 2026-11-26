import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export interface CliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export function getPythonCommand(): string {
  return process.env.PYTHON_PATH || 'python';
}

export function checkPythonAvailable(): { available: boolean; version: string } {
  const cmd = getPythonCommand();
  const proc = spawnSync(cmd, ['--version'], {
    cwd: process.cwd(),
    encoding: 'utf-8',
    timeout: 5_000,
  });
  const combined = `${proc.stdout || ''} ${proc.stderr || ''}`.trim();
  return {
    available: proc.status === 0,
    version: combined || (proc.error ? proc.error.message : 'unavailable'),
  };
}

export async function runPythonResearchCli(
  args: string[],
  timeoutMs: number = 60_000
): Promise<CliResult> {
  const pythonCmd = getPythonCommand();
  const fullArgs = ['-m', 'backend.services.research.cli', ...args];

  return new Promise<CliResult>((resolve) => {
    const proc = spawn(pythonCmd, fullArgs, {
      cwd: process.cwd(),
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      windowsHide: true,
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let timedOut = false;
    let settled = false;

    const finish = (code: number) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode: code,
        stdout: Buffer.concat(stdoutChunks).toString('utf-8'),
        stderr: Buffer.concat(stderrChunks).toString('utf-8'),
        timedOut,
      });
    };

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        if (process.platform === 'win32' && proc.pid) {
          spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], {
            windowsHide: true,
          });
        } else {
          proc.kill('SIGKILL');
        }
      } catch {
        // Ignore cleanup failures
      }
      finish(124);
    }, timeoutMs);

    proc.stdout.on('data', (chunk: Buffer) => {
      stdoutChunks.push(chunk);
    });
    proc.stderr.on('data', (chunk: Buffer) => {
      stderrChunks.push(chunk);
    });
    proc.on('error', (err) => {
      stderrChunks.push(Buffer.from(err.message, 'utf-8'));
      finish(1);
    });
    proc.on('close', (code) => {
      finish(code ?? 1);
    });
  });
}

export interface ParsedResearchArtifacts {
  jsonPath: string;
  mdPath: string;
  json: Record<string, unknown>;
  markdown: string;
}

export function readResearchArtifacts(outputDir: string): ParsedResearchArtifacts {
  const files = fs.readdirSync(outputDir);
  const jsonFile = files.find((f) => f.endsWith('_research_report.json'));
  const mdFile = files.find((f) => f.endsWith('_research_report.md'));

  if (!jsonFile) {
    throw new Error(`Expected *_research_report.json in ${outputDir}, found: [${files.join(', ')}]`);
  }
  if (!mdFile) {
    throw new Error(`Expected *_research_report.md in ${outputDir}, found: [${files.join(', ')}]`);
  }

  const jsonPath = path.join(outputDir, jsonFile);
  const mdPath = path.join(outputDir, mdFile);
  const rawJson = fs.readFileSync(jsonPath, 'utf-8');
  const markdown = fs.readFileSync(mdPath, 'utf-8');

  const json = JSON.parse(rawJson) as Record<string, unknown>;
  return { jsonPath, mdPath, json, markdown };
}
