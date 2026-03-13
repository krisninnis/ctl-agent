import fs from "node:fs/promises";
import path from "node:path";
import { definePlugin } from "@ctl/plugin-sdk";

const allowedEditableFiles = new Set(["README.md", "NOTES.md", "CHANGELOG.md"]);

function resolveWorkspaceRoot() {
  return (
    process.env.CTL_WORKSPACE_ROOT || path.resolve(process.cwd(), "../../")
  );
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export default definePlugin({
  name: "filesystem",
  version: "0.1.0",
  actions: {
    "fs.edit_file": {
      description: "Safely edits an allowed text file in the workspace",
      risk: "medium",
      async handler(input) {
        const filePath = asString(input.path);
        const instruction = asString(input.instruction, "Updated by CTL Agent");

        if (!allowedEditableFiles.has(filePath)) {
          return {
            ok: false,
            output: {
              error: `Editing this file is not allowed: ${filePath}`,
            },
          };
        }

        const workspaceRoot = resolveWorkspaceRoot();
        const absolutePath = path.resolve(workspaceRoot, filePath);

        console.log(`[filesystem plugin] workspace root: ${workspaceRoot}`);
        console.log(`[filesystem plugin] editing file: ${absolutePath}`);

        const existing = await fs
          .readFile(absolutePath, "utf8")
          .catch(() => "");
        const nextContent = `${existing}\n\n<!-- CTL Agent Update -->\n${instruction}\n`;

        await fs.writeFile(absolutePath, nextContent, "utf8");

        return {
          ok: true,
          output: {
            path: filePath,
            absolutePath,
            bytesWritten: Buffer.byteLength(nextContent, "utf8"),
            message: `Updated ${filePath}`,
          },
        };
      },
    },
  },
});
