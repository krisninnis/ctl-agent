#!/usr/bin/env node
import dotenv from "dotenv";
import path from "node:path";

dotenv.config({
  path: path.resolve(process.cwd(), "../../.env"),
});

const API_BASE_URL = process.env.CTL_API_URL || "http://localhost:3001";

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : {};

  if (!response.ok) {
    throw new Error(data?.error || `Request failed with ${response.status}`);
  }

  return data as T;
}

function printJson(value: unknown) {
  console.log(JSON.stringify(value, null, 2));
}

function getArg(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

function getPositionalArgs(): string[] {
  return process.argv.slice(2).filter((arg, index, arr) => {
    if (arg.startsWith("--")) return false;
    if (index > 0 && arr[index - 1]?.startsWith("--")) return false;
    return true;
  });
}

async function runCommand(commandText: string) {
  const workspaceId = getArg("--workspace") || "local-dev";
  const actorId = getArg("--actor") || "kris";
  const mode = (getArg("--mode") || "plan_then_execute") as
    | "plan"
    | "execute"
    | "plan_then_execute";

  const result = await http("/v1/jobs", {
    method: "POST",
    body: JSON.stringify({
      workspaceId,
      actor: {
        type: "user",
        id: actorId,
      },
      mode,
      command: commandText,
      approvalPolicy: "interactive",
    }),
  });

  printJson(result);
}

async function listJobs() {
  const result = await http("/v1/jobs");
  printJson(result);
}

async function showJob(jobId: string) {
  const result = await http(`/v1/jobs/${jobId}`);
  printJson(result);
}

async function listPlugins() {
  const result = await http("/v1/plugins");
  printJson(result);
}

async function approveJob(jobId: string, approved: boolean) {
  const result = await http(`/v1/jobs/${jobId}/approve`, {
    method: "POST",
    body: JSON.stringify({
      approved,
    }),
  });

  printJson(result);
}

function printHelp() {
  console.log(`
CTL Agent CLI

Usage:
  ctl run "edit README"
  ctl jobs list
  ctl jobs show <job-id>
  ctl jobs approve <job-id>
  ctl jobs reject <job-id>
  ctl plugins list

Options:
  --workspace <id>   Workspace id (default: local-dev)
  --actor <id>       Actor id (default: kris)
  --mode <mode>      plan | execute | plan_then_execute
  `);
}

async function main() {
  const args = getPositionalArgs();
  const [command, subcommand, third] = args;

  if (!command) {
    printHelp();
    return;
  }

  if (command === "run") {
    const commandText = process.argv
      .slice(3)
      .join(" ")
      .trim()
      .replace(/^"|"$/g, "");

    if (!commandText) {
      throw new Error('Usage: ctl run "your command"');
    }

    await runCommand(commandText);
    return;
  }

  if (command === "jobs" && subcommand === "list") {
    await listJobs();
    return;
  }

  if (command === "jobs" && subcommand === "show" && third) {
    await showJob(third);
    return;
  }

  if (command === "jobs" && subcommand === "approve" && third) {
    await approveJob(third, true);
    return;
  }

  if (command === "jobs" && subcommand === "reject" && third) {
    await approveJob(third, false);
    return;
  }

  if (command === "plugins" && subcommand === "list") {
    await listPlugins();
    return;
  }

  printHelp();
}

main().catch((error) => {
  console.error("[ctl]", error instanceof Error ? error.message : error);
  process.exit(1);
});
