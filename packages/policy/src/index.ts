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
    step.tool === "git.diff"
  ) {
    return {
      allowed: true,
      requiresApproval: true,
      risk: "medium",
      reason: "This action requires approval",
    };
  }

  if (step.tool === "shell.exec") {
    return {
      allowed: true,
      requiresApproval: true,
      risk: "high",
      reason: "Shell execution requires explicit approval",
    };
  }

  return {
    allowed: false,
    requiresApproval: false,
    risk: "high",
    reason: `Tool not allowed by policy: ${step.tool}`,
  };
}
