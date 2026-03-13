import fs from "node:fs/promises";
import path from "node:path";
import type {
  ApprovalDecision,
  CommandRequest,
  JobEvent,
  JobRecord,
  JobStatus,
} from "@ctl/core";

const connectionString = process.env.DATABASE_URL;
const useFileDb = !connectionString;

if (!connectionString) {
  console.warn("DATABASE_URL not set — running in dev file-db mode");
}

interface FileDbShape {
  jobs: JobRecord[];
  events: JobEvent[];
}

const devDbPath =
  process.env.CTL_DEV_DB_PATH ||
  path.resolve(process.cwd(), "../../.ctl-dev-db.json");

console.log(`[db] using dev db path: ${devDbPath}`);

function nowIso() {
  return new Date().toISOString();
}

function randomId() {
  return crypto.randomUUID();
}

async function readFileDb(): Promise<FileDbShape> {
  try {
    const raw = await fs.readFile(devDbPath, "utf8");
    const parsed = JSON.parse(raw) as FileDbShape;

    return {
      jobs: parsed.jobs ?? [],
      events: parsed.events ?? [],
    };
  } catch {
    const initial: FileDbShape = {
      jobs: [],
      events: [],
    };

    await writeFileDb(initial);
    return initial;
  }
}

async function writeFileDb(data: FileDbShape): Promise<void> {
  await fs.writeFile(devDbPath, JSON.stringify(data, null, 2), "utf8");
}

export async function createJob(input: CommandRequest): Promise<JobRecord> {
  if (useFileDb) {
    const db = await readFileDb();

    const job: JobRecord = {
      id: randomId(),
      workspaceId: input.workspaceId,
      actorType: input.actor.type,
      actorId: input.actor.id,
      mode: input.mode,
      command: input.command,
      context: input.context ?? {},
      approvalPolicy: input.approvalPolicy ?? "interactive",
      status: "queued",
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };

    db.jobs.unshift(job);
    db.events.push({
      id: randomId(),
      jobId: job.id,
      type: "job_created",
      payload: {
        command: job.command,
        mode: job.mode,
      },
      createdAt: nowIso(),
    });

    await writeFileDb(db);
    return job;
  }

  throw new Error("Postgres mode not wired in this step");
}

export async function getJobs(): Promise<JobRecord[]> {
  if (useFileDb) {
    const db = await readFileDb();
    return db.jobs;
  }

  throw new Error("Postgres mode not wired in this step");
}

export async function getJobById(id: string): Promise<JobRecord | null> {
  if (useFileDb) {
    const db = await readFileDb();
    return db.jobs.find((job) => job.id === id) ?? null;
  }

  throw new Error("Postgres mode not wired in this step");
}

export async function updateJobStatus(
  id: string,
  status: JobStatus,
): Promise<JobRecord | null> {
  if (useFileDb) {
    const db = await readFileDb();
    const job = db.jobs.find((item) => item.id === id) ?? null;

    if (!job) return null;

    job.status = status;
    job.updatedAt = nowIso();

    await writeFileDb(db);
    return job;
  }

  throw new Error("Postgres mode not wired in this step");
}

export async function appendJobEvent(
  jobId: string,
  type: JobEvent["type"],
  payload: Record<string, unknown>,
): Promise<void> {
  if (useFileDb) {
    const db = await readFileDb();

    db.events.push({
      id: randomId(),
      jobId,
      type,
      payload,
      createdAt: nowIso(),
    });

    await writeFileDb(db);
    return;
  }

  throw new Error("Postgres mode not wired in this step");
}

export async function getJobEvents(jobId: string): Promise<JobEvent[]> {
  if (useFileDb) {
    const db = await readFileDb();
    return db.events.filter((event) => event.jobId === jobId);
  }

  throw new Error("Postgres mode not wired in this step");
}

export async function claimNextQueuedJob(): Promise<JobRecord | null> {
  if (useFileDb) {
    const db = await readFileDb();

    const queuedJobs = db.jobs
      .filter((item) => item.status === "queued")
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    console.log(`[db] queued jobs visible to worker: ${queuedJobs.length}`);

    const job = queuedJobs[0] ?? null;

    if (!job) return null;

    console.log(`[db] claiming job ${job.id}`);

    const storedJob = db.jobs.find((item) => item.id === job.id);
    if (!storedJob) return null;

    storedJob.status = "planning";
    storedJob.updatedAt = nowIso();

    await writeFileDb(db);
    return storedJob;
  }

  throw new Error("Postgres mode not wired in this step");
}

export async function approveJob(
  id: string,
  decision: ApprovalDecision,
): Promise<JobRecord | null> {
  if (useFileDb) {
    const db = await readFileDb();
    const job = db.jobs.find((item) => item.id === id) ?? null;

    if (!job) return null;
    if (job.status !== "awaiting_approval") return job;

    const currentContext = job.context ?? {};
    job.context = {
      ...currentContext,
      approvalGranted: Boolean(decision.approved),
      approvalGrantedAt: decision.approved ? nowIso() : null,
      approvalReason: decision.reason ?? null,
    };

    job.status = decision.approved ? "queued" : "cancelled";
    job.updatedAt = nowIso();

    db.events.push({
      id: randomId(),
      jobId: id,
      type: decision.approved ? "approval_granted" : "approval_rejected",
      payload: {
        approved: decision.approved,
        reason: decision.reason ?? null,
      },
      createdAt: nowIso(),
    });

    await writeFileDb(db);
    return job;
  }

  throw new Error("Postgres mode not wired in this step");
}
