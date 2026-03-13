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

async function runGitCommand(args: string[]) {
  const cwd = resolveWorkspaceRoot();

  try {
    const { stdout, stderr } = await execFileAsync("git", args, {
      cwd,
      windowsHide: true,
      timeout: 20000,
    });

    return {
      ok: true,
      output: {
        command: "git",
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
        error: error?.message ?? "Git command failed",
        stdout: error?.stdout ?? "",
        stderr: error?.stderr ?? "",
      },
    };
  }
}

export default definePlugin({
  name: "shell",
  version: "0.2.0",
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
        return runGitCommand(["status", "--short"]);
      },
    },
    "git.branch_list": {
      description: "Lists local git branches",
      risk: "low",
      async handler() {
        return runGitCommand(["branch"]);
      },
    },
    "git.diff": {
      description: "Shows git diff for the workspace",
      risk: "medium",
      async handler() {
        return runGitCommand(["diff"]);
      },
    },
    "git.create_branch": {
      description: "Creates and checks out a new local branch",
      risk: "medium",
      async handler(input) {
        const name = asString(input.name, "").trim();

        if (!name) {
          return {
            ok: false,
            output: {
              error: "Branch name is required",
            },
          };
        }

        return runGitCommand(["checkout", "-b", name]);
      },
    },
    "git.commit_all": {
      description: "Stages all changes and creates a commit",
      risk: "high",
      async handler(input) {
        const message = asString(input.message, "CTL Agent commit").trim();
        const cwd = resolveWorkspaceRoot();

        try {
          await execFileAsync("git", ["add", "."], {
            cwd,
            windowsHide: true,
            timeout: 15000,
          });

          const { stdout, stderr } = await execFileAsync(
            "git",
            ["commit", "-m", message],
            {
              cwd,
              windowsHide: true,
              timeout: 15000,
            },
          );

          return {
            ok: true,
            output: {
              command: "git",
              args: ["add .", `commit -m "${message}"`],
              cwd,
              stdout,
              stderr,
            },
          };
        } catch (error: any) {
          return {
            ok: false,
            output: {
              error: error?.message ?? "Git commit failed",
              stdout: error?.stdout ?? "",
              stderr: error?.stderr ?? "",
            },
          };
        }
      },
    },
    "git.push_branch": {
      description: "Pushes the current branch or a named branch to origin",
      risk: "high",
      async handler(input) {
        const branch = asString(input.branch, "").trim();

        if (!branch) {
          return {
            ok: false,
            output: {
              error: "Branch name is required for push",
            },
          };
        }

        return runGitCommand(["push", "-u", "origin", branch]);
      },
    },
  },
});
