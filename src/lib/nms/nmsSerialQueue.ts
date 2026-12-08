import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

type RecordState<T> = {
  id: string;
  value: T;
  sequence: number;
  status: "queued" | "running" | "completed" | "failed";
  error?: string;
};

// One instance per Node process. The production generator has one Node worker.
// Persist only job references here; full bundle payloads stay in bundle storage.
export class NmsSerialQueue<T> {
  private pending: RecordState<T>[] = [];
  private known = new Set<string>();
  private active = false;
  private draining: Promise<void> | null = null;
  private sequence = 0;
  private submissions: Promise<unknown> = Promise.resolve();
  readonly ready: Promise<void>;

  constructor(
    private directory: string,
    private work: (value: T) => Promise<unknown>,
    private report: (id: string, error: unknown) => void = (id, error) => console.error("[NMS queue] failed", { id, error }),
  ) {
    this.ready = this.restore();
  }

  private filename(id: string) {
    return path.join(this.directory, `${createHash("sha256").update(id).digest("hex")}.json`);
  }

  private async save(record: RecordState<T>) {
    const file = this.filename(record.id);
    const temporary = `${file}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(record), "utf8");
    await rename(temporary, file);
  }

  private async restore() {
    await mkdir(this.directory, { recursive: true });
    for (const name of await readdir(this.directory)) {
      if (!name.endsWith(".json")) continue;
      const record = JSON.parse(await readFile(path.join(this.directory, name), "utf8")) as RecordState<T>;
      if (!record.id || !Number.isSafeInteger(record.sequence) || !["queued", "running", "completed", "failed"].includes(record.status)) {
        throw new Error(`Invalid NMS queue record: ${name}`);
      }
      this.known.add(record.id);
      this.sequence = Math.max(this.sequence, record.sequence);
      if (record.status === "queued" || record.status === "running") this.pending.push(record);
    }
    this.pending.sort((a, b) => a.sequence - b.sequence);
    this.kick();
  }

  enqueue(id: string, value: T): Promise<boolean> {
    const submission = this.submissions.then(async () => {
      await this.ready;
      if (this.known.has(id)) return false;
      const record: RecordState<T> = { id, value, sequence: ++this.sequence, status: "queued" };
      await this.save(record);
      this.known.add(id);
      this.pending.push(record);
      this.kick();
      return true;
    });
    this.submissions = submission.catch(() => {});
    return submission;
  }

  private kick() {
    if (this.active || !this.pending.length) return;
    this.active = true;
    this.draining = this.drain().finally(() => {
      this.active = false;
      this.kick();
    });
  }

  async whenIdle() {
    await this.ready;
    await this.submissions;
    while (this.active) await this.draining;
  }

  private async drain() {
    while (this.pending.length) {
      const record = this.pending.shift()!;
      try {
        record.status = "running";
        await this.save(record);
        await this.work(record.value);
        record.status = "completed";
        await this.save(record);
      } catch (error) {
        record.status = "failed";
        record.error = error instanceof Error ? error.message : String(error);
        try { await this.save(record); } catch (saveError) { this.report(record.id, saveError); }
        this.report(record.id, error);
      }
    }
  }
}
