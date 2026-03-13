import type { JobPlan, PlannedStep, RiskLevel } from "@ctl/core";

export interface PlannerInput {
  jobId: string;
  command: string;
  mode: "plan" | "execute" | "plan_then_execute";
  context?: Record<string, unknown> | null;
}

function inferRisk(tool: string): RiskLevel {
  if (tool.includes("shell")) return "high";
  if (
    tool.includes("edit") ||
    tool.includes("github") ||
    tool.includes("http") ||
    tool.includes("diff")
  ) {
    return "medium";
  }
  return "low";
}

function makeStep(
  id: string,
  tool: string,
  input: Record<string, unknown>,
): PlannedStep {
  const risk = inferRisk(tool);

  return {
    id,
    tool,
    input,
    risk,
    requiresApproval: risk !== "low",
    status: "pending",
  };
}

export function buildPlan(input: PlannerInput): JobPlan {
  const command = input.command.toLowerCase().trim();

  let steps: PlannedStep[];

  if (command.includes("readme")) {
    steps = [
      makeStep("step-1", "fs.edit_file", {
        path: "README.md",
        instruction: input.command,
      }),
    ];
  } else if (command.includes("git status")) {
    steps = [makeStep("step-1", "git.status", {})];
  } else if (command.includes("git diff")) {
    steps = [makeStep("step-1", "git.diff", {})];
  } else if (
    command.includes("list branches") ||
    command.includes("git branches")
  ) {
    steps = [makeStep("step-1", "git.branch_list", {})];
  } else if (command.includes("run tests")) {
    steps = [
      makeStep("step-1", "shell.exec", {
        command: "pnpm",
        args: ["test"],
      }),
    ];
  } else if (command.includes("run lint")) {
    steps = [
      makeStep("step-1", "shell.exec", {
        command: "pnpm",
        args: ["lint"],
      }),
    ];
  } else if (
    command.includes("github") ||
    command.includes("pull request") ||
    command.includes("pr")
  ) {
    steps = [
      makeStep("step-1", "stub.analyze", {
        instruction: "GitHub PR flow not implemented yet",
      }),
    ];
  } else if (
    command.includes("fetch") ||
    command.includes("api") ||
    command.includes("http")
  ) {
    steps = [
      makeStep("step-1", "http.request", {
        instruction: input.command,
      }),
    ];
  } else if (command.includes("hello")) {
    steps = [
      makeStep("step-1", "stub.echo", {
        message: input.command,
      }),
    ];
  } else {
    steps = [
      makeStep("step-1", "stub.analyze", {
        instruction: input.command,
      }),
    ];
  }

  return {
    jobId: input.jobId,
    summary: `Plan generated for command: ${input.command}`,
    steps,
  };
}
