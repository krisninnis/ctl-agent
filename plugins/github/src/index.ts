import { definePlugin } from "@ctl/plugin-sdk";

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

async function openPullRequest(input: Record<string, unknown>) {
  const token = process.env.GITHUB_TOKEN;
  const owner = process.env.GITHUB_OWNER;
  const repo = process.env.GITHUB_REPO;

  if (!token || !owner || !repo) {
    return {
      ok: false,
      output: {
        error: "Missing GITHUB_TOKEN, GITHUB_OWNER, or GITHUB_REPO",
      },
    };
  }

  const title = asString(input.title, "CTL Agent PR");
  const body = asString(input.body, "");
  const branch = asString(input.branch, "");
  const base = asString(input.base, "main");

  if (!branch) {
    return {
      ok: false,
      output: {
        error: "Branch is required for PR creation",
      },
    };
  }

  const response = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/pulls`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "ctl-agent",
      },
      body: JSON.stringify({
        title,
        body,
        head: branch,
        base,
        draft: true,
      }),
    },
  );

  const data = await response.json();

  if (!response.ok) {
    return {
      ok: false,
      output: {
        error: data?.message || "GitHub PR creation failed",
        details: data,
      },
    };
  }

  return {
    ok: true,
    output: {
      mode: "live",
      pr: {
        number: data.number,
        title: data.title,
        url: data.html_url,
        state: data.state,
        draft: data.draft,
      },
    },
  };
}

export default definePlugin({
  name: "github",
  version: "0.2.0",
  actions: {
    "stub.echo": {
      description: "Echoes a message back",
      risk: "low",
      async handler(input) {
        const message = asString(input.message, "Hello from CTL Agent");
        return {
          ok: true,
          output: {
            message,
            echoed: true,
          },
        };
      },
    },
    "stub.analyze": {
      description: "Analyzes an instruction in stub mode",
      risk: "low",
      async handler(input) {
        const instruction = asString(input.instruction, "No instruction");
        return {
          ok: true,
          output: {
            summary: `Analyzed instruction: ${instruction}`,
            suggestedNextAction: "Review generated plan",
          },
        };
      },
    },
    "http.request": {
      description: "Mock HTTP request action",
      risk: "medium",
      async handler(input) {
        const instruction = asString(input.instruction, "No instruction");
        return {
          ok: true,
          output: {
            mode: "mock",
            message: `HTTP tool not yet live. Received instruction: ${instruction}`,
          },
        };
      },
    },
    "github.open_pr": {
      description: "Creates a draft pull request on GitHub",
      risk: "high",
      async handler(input) {
        return openPullRequest(input);
      },
    },
  },
});
