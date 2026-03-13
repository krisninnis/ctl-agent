import dotenv from "dotenv";
import path from "node:path";

dotenv.config({
  path: path.resolve(process.cwd(), "../../.env"),
});
import { buildPlan } from "@ctl/agent";
import { appendJobEvent, claimNextQueuedJob, updateJobStatus } from "@ctl/db";
import { executeToolStep } from "@ctl/executor";
import { evaluateStepPolicy } from "@ctl/policy";

const pollIntervalMs = Number(process.env.WORKER_POLL_INTERVAL_MS ?? 2000);

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function executeStep(
  jobId: string,
  step: { id: string; tool: string; input: Record<string, unknown> },
) {
  await appendJobEvent(jobId, "step_started", {
    stepId: step.id,
    tool: step.tool,
    input: step.input,
  });

  await sleep(300);

  const result = await executeToolStep({
    jobId,
    step,
  });

  if (!result.ok) {
    await appendJobEvent(jobId, "step_failed", {
      stepId: step.id,
      tool: step.tool,
      output: result.output,
    });

    throw new Error(
      typeof result.output.error === "string"
        ? result.output.error
        : `Step failed: ${step.tool}`,
    );
  }

  await appendJobEvent(jobId, "step_completed", {
    stepId: step.id,
    tool: step.tool,
    output: result.output,
  });
}

async function processOneJob() {
  const job = await claimNextQueuedJob();

  if (!job) {
    return false;
  }

  console.log(`[worker] claimed job ${job.id}`);

  try {
    await appendJobEvent(job.id, "planning_started", {
      message: "Worker started planning",
    });

    const plan = buildPlan({
      jobId: job.id,
      command: job.command,
      mode: job.mode,
      context: job.context,
    });

    await appendJobEvent(job.id, "plan_created", {
      summary: plan.summary,
      steps: plan.steps,
    });

    const approvalAlreadyGranted = Boolean(job.context?.approvalGranted);

    for (const step of plan.steps) {
      const policy = evaluateStepPolicy(step);

      if (!policy.allowed) {
        await updateJobStatus(job.id, "failed");
        await appendJobEvent(job.id, "job_failed", {
          reason: policy.reason,
          tool: step.tool,
        });
        return true;
      }

      if (
        policy.requiresApproval &&
        job.approvalPolicy !== "auto" &&
        !approvalAlreadyGranted
      ) {
        await updateJobStatus(job.id, "awaiting_approval");
        await appendJobEvent(job.id, "approval_required", {
          stepId: step.id,
          tool: step.tool,
          risk: policy.risk,
          reason: policy.reason,
        });

        console.log(
          `[worker] approval required for job ${job.id} step ${step.tool}`,
        );
        return true;
      }

      await updateJobStatus(job.id, "processing");
      await appendJobEvent(job.id, "job_started", {
        message: "Job execution started",
      });

      await executeStep(job.id, step);
    }

    await updateJobStatus(job.id, "completed");

    await appendJobEvent(job.id, "job_completed", {
      message: "Job completed successfully",
    });

    console.log(`[worker] completed job ${job.id}`);
  } catch (error) {
    console.error(`[worker] failed job ${job.id}`, error);

    await updateJobStatus(job.id, "failed");

    await appendJobEvent(job.id, "job_failed", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }

  return true;
}

async function main() {
  console.log(`[worker] started, poll interval ${pollIntervalMs}ms`);

  while (true) {
    try {
      const handled = await processOneJob();

      if (!handled) {
        await sleep(pollIntervalMs);
      }
    } catch (error) {
      console.error("[worker] loop error", error);
      await sleep(pollIntervalMs);
    }
  }
}

main().catch((error) => {
  console.error("[worker] fatal error", error);
  process.exit(1);
});
