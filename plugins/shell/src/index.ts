import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { definePlugin } from "@ctl/plugin-sdk";

const execFileAsync = promisify(execFile);

function resolveWorkspaceRoot() {
  return (
    process.env.CTL_WORKSPACE_ROOT || path.resolve(process.cwd(), "../../")
  );
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

const allowedCommandPatterns: Record<string, string[][]> = {
  git: [["status"], ["status", "--short"], ["branch"], ["diff"]],
  pnpm: [["test"], ["lint"], ["typecheck"]],
  npm: [["test"], ["run", "lint"], ["run", "test"]],
};

function matchesAllowedPattern(command: string, args: string[]) {
  const patterns = allowedCommandPatterns[command];
  if (!patterns) return false;

  return patterns.some((pattern) => {
    if (pattern.length !== args.length) return false;
    return pattern.every((part, index) => part === args[index]);
  });
}

async function runAllowedCommand(command: string, args: string[]) {
  if (!matchesAllowedPattern(command, args)) {
    return {
      ok: false,
      output: {
        error: `Command pattern not allowed: ${command} ${args.join(" ")}`,
      },
    };
  }

  const cwd = resolveWorkspaceRoot();

  try {
    const { stdout, stderr } = await execFileAsync(command, args, {
      cwd,
      windowsHide: true,
      timeout: 15000,
    });

    return {
      ok: true,
      output: {
        command,
        args,
        cwd,
        stdout,
        stderr,
      },
    };
  } catch (error: any) {
    return {
      ok: false,
      output: {
        error: error?.message ?? "Shell command failed",
        stdout: error?.stdout ?? "",
        stderr: error?.stderr ?? "",
      },
    };
  }
}

export default definePlugin({
  name: "shell",
  version: "0.1.0",
  actions: {
    "shell.exec": {
      description: "Runs an allowlisted shell command inside the workspace",
      risk: "high",
      async handler(input) {
        const command = asString(input.command);
        const args = Array.isArray(input.args)
          ? input.args.map((item) => String(item))
          : [];

        return runAllowedCommand(command, args);
      },
    },
    "git.status": {
      description: "Gets git status for the workspace",
      risk: "low",
      async handler() {
        return runAllowedCommand("git", ["status", "--short"]);
      },
    },
    "git.branch_list": {
      description: "Lists local git branches",
      risk: "low",
      async handler() {
        return runAllowedCommand("git", ["branch"]);
      },
    },
    "git.diff": {
      description: "Shows git diff for the workspace",
      risk: "medium",
      async handler() {
        return runAllowedCommand("git", ["diff"]);
      },
    },
  },
});
