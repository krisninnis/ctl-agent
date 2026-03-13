import type { PlannedStep, RiskLevel } from "@ctl/core";

export interface PolicyDecision {
  allowed: boolean;
  requiresApproval: boolean;
  risk: RiskLevel;
  reason: string;
}

export function evaluateStepPolicy(step: PlannedStep): PolicyDecision {
  if (
    step.tool === "stub.echo" ||
    step.tool === "stub.analyze" ||
    step.tool === "git.status" ||
    step.tool === "git.branch_list"
  ) {
    return {
      allowed: true,
      requiresApproval: false,
      risk: "low",
      reason: "Low-risk read-only tool",
    };
  }

  if (
    step.tool === "fs.edit_file" ||
    step.tool === "http.request" ||
    step.tool === "git.diff" ||
    step.tool === "git.create_branch"
  ) {
    return {
      allowed: true,
      requiresApproval: true,
      risk: "medium",
      reason: "This action requires approval",
    };
  }

  if (
    step.tool === "shell.exec" ||
    step.tool === "git.commit_all" ||
    step.tool === "git.push_branch" ||
    step.tool === "github.open_pr"
  ) {
    return {
      allowed: true,
      requiresApproval: true,
      risk: "high",
      reason: "This action requires explicit approval",
    };
  }

  return {
    allowed: false,
    requiresApproval: false,
    risk: "high",
    reason: `Tool not allowed by policy: ${step.tool}`,
  };
}
