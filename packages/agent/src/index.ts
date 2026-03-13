import type { JobPlan, PlannedStep, RiskLevel } from "@ctl/core";

export interface PlannerInput {
  jobId: string;
  command: string;
  mode: "plan" | "execute" | "plan_then_execute";
  context?: Record<string, unknown> | null;
}

function inferRisk(tool: string): RiskLevel {
  if (
    tool.includes("shell") ||
    tool.includes("commit") ||
    tool.includes("open_pr") ||
    tool.includes("push_branch")
  ) {
    return "high";
  }

  if (
    tool.includes("edit") ||
    tool.includes("github") ||
    tool.includes("http") ||
    tool.includes("diff") ||
    tool.includes("create_branch")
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
  const branchName = `ctl/${input.jobId.slice(0, 8)}`;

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
  } else if (command.includes("create branch")) {
    steps = [
      makeStep("step-1", "git.create_branch", {
        name: branchName,
      }),
    ];
  } else if (command.includes("commit changes")) {
    steps = [
      makeStep("step-1", "git.commit_all", {
        message: `CTL Agent commit for job ${input.jobId.slice(0, 8)}`,
      }),
    ];
  } else if (
    command.includes("open pr") ||
    command.includes("open pull request")
  ) {
    steps = [
      makeStep("step-1", "git.push_branch", {
        branch: branchName,
      }),
      makeStep("step-2", "github.open_pr", {
        title: `CTL Agent PR for ${input.jobId.slice(0, 8)}`,
        body: `Automated PR generated for command: ${input.command}`,
        branch: branchName,
      }),
    ];
  } else if (command.includes("prepare pr")) {
    steps = [
      makeStep("step-1", "git.create_branch", {
        name: branchName,
      }),
      makeStep("step-2", "git.commit_all", {
        message: `CTL Agent commit for job ${input.jobId.slice(0, 8)}`,
      }),
      makeStep("step-3", "git.push_branch", {
        branch: branchName,
      }),
      makeStep("step-4", "github.open_pr", {
        title: `CTL Agent PR for ${input.jobId.slice(0, 8)}`,
        body: `Automated PR generated for command: ${input.command}`,
        branch: branchName,
      }),
    ];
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
