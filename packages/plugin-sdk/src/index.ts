export type PluginRiskLevel = "low" | "medium" | "high";

export interface PluginActionContext {
  jobId: string;
}

export interface PluginActionResult {
  ok: boolean;
  output: Record<string, unknown>;
}

export interface PluginActionDefinition {
  description: string;
  risk: PluginRiskLevel;
  handler: (
    input: Record<string, unknown>,
    context: PluginActionContext,
  ) => Promise<PluginActionResult>;
}

export interface CtlPlugin {
  name: string;
  version: string;
  actions: Record<string, PluginActionDefinition>;
}

export function definePlugin(plugin: CtlPlugin): CtlPlugin {
  return plugin;
}
