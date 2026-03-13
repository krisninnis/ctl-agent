import filesystemPlugin from "@ctl/plugin-filesystem";
import utilityPlugin from "@ctl/plugin-github";
import shellPlugin from "@ctl/plugin-shell";
import type { CtlPlugin } from "@ctl/plugin-sdk";

export interface ExecuteToolStepInput {
  jobId: string;
  step: {
    id: string;
    tool: string;
    input: Record<string, unknown>;
  };
}

export interface ExecuteToolStepResult {
  ok: boolean;
  output: Record<string, unknown>;
}

const installedPlugins: CtlPlugin[] = [
  filesystemPlugin,
  utilityPlugin,
  shellPlugin,
];

function findAction(toolName: string) {
  for (const plugin of installedPlugins) {
    const action = plugin.actions[toolName];
    if (action) {
      return {
        plugin,
        action,
      };
    }
  }

  return null;
}

export function listInstalledPlugins() {
  return installedPlugins.map((plugin) => ({
    name: plugin.name,
    version: plugin.version,
    actions: Object.keys(plugin.actions),
  }));
}

export async function executeToolStep(
  input: ExecuteToolStepInput,
): Promise<ExecuteToolStepResult> {
  const match = findAction(input.step.tool);

  if (!match) {
    return {
      ok: false,
      output: {
        error: `Unknown tool: ${input.step.tool}`,
      },
    };
  }

  console.log(
    `[executor] tool ${input.step.tool} resolved to plugin ${match.plugin.name}@${match.plugin.version}`,
  );

  return match.action.handler(input.step.input, {
    jobId: input.jobId,
  });
}
