import { definePlugin } from "@ctl/plugin-sdk";

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export default definePlugin({
  name: "utility",
  version: "0.1.0",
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
  },
});
