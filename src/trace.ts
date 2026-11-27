/**
 * Trace log: one JSON line per event, written to
 * output/trace-<runId>.jsonl. This is the audit trail — every decision
 * the agent makes, with its reason, is recorded here.
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { TraceEvent } from './types.js';

export class Trace {
  readonly runId: string;
  private file: string;

  constructor(rootDir: string, runId: string) {
    this.runId = runId;
    mkdirSync(join(rootDir, 'output'), { recursive: true });
    this.file = join(rootDir, 'output', `trace-${runId}.jsonl`);
  }

  event(step: string, fields: Omit<TraceEvent, 'ts' | 'runId' | 'step'> = {}): void {
    const ev: TraceEvent = { ts: new Date().toISOString(), runId: this.runId, step, ...fields };
    appendFileSync(this.file, JSON.stringify(ev) + '\n');
    console.log(
      `[${ev.ts}] ${step}${fields.candidate ? ' :: ' + fields.candidate : ''}` +
        `${fields.decision ? ' -> ' + fields.decision : ''}` +
        `${fields.reason ? ' (' + fields.reason + ')' : ''}`,
    );
  }

  get path(): string {
    return this.file;
  }
}
