import dotenv from "dotenv";
import path from "node:path";

dotenv.config({
  path: path.resolve(process.cwd(), "../../.env"),
});
import Fastify from "fastify";
import { z } from "zod";
import {
  approveJob,
  createJob,
  getJobById,
  getJobs,
  getJobEvents,
} from "@ctl/db";
import { listInstalledPlugins } from "@ctl/executor";
import type { CommandRequest } from "@ctl/core";

const port = Number(process.env.PORT ?? 3001);

const app = Fastify({
  logger: true,
});

const actorSchema = z.object({
  type: z.enum(["user", "system", "api_key"]),
  id: z.string().min(1),
});

const commandRequestSchema = z.object({
  idempotencyKey: z.string().optional(),
  workspaceId: z.string().min(1),
  actor: actorSchema,
  mode: z.enum(["plan", "execute", "plan_then_execute"]),
  command: z.string().min(1),
  context: z.record(z.unknown()).optional(),
  approvalPolicy: z.enum(["auto", "interactive", "manual"]).optional(),
});

app.get("/health", async () => {
  return {
    ok: true,
    service: "api",
  };
});

app.post("/v1/jobs", async (request, reply) => {
  const parsed = commandRequestSchema.safeParse(request.body);

  if (!parsed.success) {
    return reply.status(400).send({
      error: "Invalid request body",
      details: parsed.error.flatten(),
    });
  }

  const input: CommandRequest = parsed.data;
  const job = await createJob(input);

  return reply.status(201).send({
    job,
  });
});

app.get("/v1/jobs", async () => {
  const jobs = await getJobs();
  return { jobs };
});

app.get("/v1/jobs/:id", async (request, reply) => {
  const paramsSchema = z.object({
    id: z.string().uuid(),
  });

  const parsed = paramsSchema.safeParse(request.params);

  if (!parsed.success) {
    return reply.status(400).send({
      error: "Invalid job id",
    });
  }

  const job = await getJobById(parsed.data.id);

  if (!job) {
    return reply.status(404).send({
      error: "Job not found",
    });
  }

  const events = await getJobEvents(job.id);

  return {
    job,
    events,
  };
});

app.post("/v1/jobs/:id/approve", async (request, reply) => {
  const paramsSchema = z.object({
    id: z.string().uuid(),
  });

  const bodySchema = z.object({
    approved: z.boolean(),
    reason: z.string().optional(),
  });

  const parsedParams = paramsSchema.safeParse(request.params);
  const parsedBody = bodySchema.safeParse(request.body ?? {});

  if (!parsedParams.success) {
    return reply.status(400).send({ error: "Invalid job id" });
  }

  if (!parsedBody.success) {
    return reply.status(400).send({ error: "Invalid approval payload" });
  }

  const job = await approveJob(parsedParams.data.id, parsedBody.data);

  if (!job) {
    return reply.status(404).send({ error: "Job not found" });
  }

  return {
    job,
  };
});

app.get("/v1/plugins", async () => {
  return {
    plugins: listInstalledPlugins(),
  };
});

const start = async () => {
  try {
    await app.listen({
      port,
      host: "0.0.0.0",
    });

    app.log.info(`API listening on http://localhost:${port}`);
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

start();
