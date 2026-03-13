create extension if not exists "pgcrypto";

create table if not exists jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null,
  actor_type text not null check (actor_type in ('user', 'system', 'api_key')),
  actor_id text not null,
  mode text not null check (mode in ('plan', 'execute', 'plan_then_execute')),
  command text not null,
  context jsonb,
  approval_policy text not null default 'interactive'
    check (approval_policy in ('auto', 'interactive', 'manual')),
  status text not null default 'queued'
    check (status in (
      'queued',
      'planning',
      'awaiting_approval',
      'processing',
      'completed',
      'failed',
      'cancelled'
    )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_jobs_status_created_at
  on jobs(status, created_at);

create index if not exists idx_jobs_workspace_id
  on jobs(workspace_id);

create table if not exists job_events (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs(id) on delete cascade,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_job_events_job_id_created_at
  on job_events(job_id, created_at);

create table if not exists job_artifacts (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs(id) on delete cascade,
  kind text not null check (kind in ('log', 'diff', 'file', 'json')),
  path text not null,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_job_artifacts_job_id_created_at
  on job_artifacts(job_id, created_at);