export type JobStatus =
  | "queued"
  | "planning"
  | "awaiting_approval"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled";

export type JobMode = "plan" | "execute" | "plan_then_execute";

export type RiskLevel = "low" | "medium" | "high";

export interface Actor {
  type: "user" | "system" | "api_key";
  id: string;
}

export interface CommandRequest {
  idempotencyKey?: string;
  workspaceId: string;
  actor: Actor;
  mode: JobMode;
  command: string;
  context?: Record<string, unknown>;
  approvalPolicy?: "auto" | "interactive" | "manual";
}

export interface JobRecord {
  id: string;
  workspaceId: string;
  actorType: Actor["type"];
  actorId: string;
  mode: JobMode;
  command: string;
  context: Record<string, unknown> | null;
  approvalPolicy: "auto" | "interactive" | "manual";
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PlannedStep {
  id: string;
  tool: string;
  input: Record<string, unknown>;
  risk: RiskLevel;
  requiresApproval: boolean;
  status?: "pending" | "running" | "completed" | "failed" | "skipped";
}

export interface JobPlan {
  jobId: string;
  steps: PlannedStep[];
  summary: string;
}

export interface JobEvent {
  id?: string;
  jobId: string;
  type:
    | "job_created"
    | "planning_started"
    | "plan_created"
    | "approval_required"
    | "approval_granted"
    | "approval_rejected"
    | "job_started"
    | "step_started"
    | "step_completed"
    | "step_failed"
    | "job_completed"
    | "job_failed";
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface JobArtifact {
  id: string;
  jobId: string;
  kind: "log" | "diff" | "file" | "json";
  path: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface CreateJobResult {
  job: JobRecord;
}

export interface ApprovalDecision {
  approved: boolean;
  reason?: string;
}
