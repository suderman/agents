import { execFileSync } from "node:child_process";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

function runGuard(args: string[]): { allowed: boolean; reason?: string } {
  const juneBin = process.env.ORG_EDIT_JUNE || "june";
  try {
    execFileSync(juneBin, ["org", "guard", ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 5_000,
    });
    return { allowed: true };
  } catch (error) {
    const err = error as { status?: number; stderr?: string; message?: string };
    const stderr = err.stderr?.trim() ?? "";
    if (err.status === 2 && stderr.startsWith("Direct local write")) {
      return {
        allowed: false,
        reason: stderr,
      };
    }
    // Fail open only if `june` is missing or predates `june org guard`.
    return { allowed: true };
  }
}

export default function orgWriteGuardExtension(pi: ExtensionAPI) {
  pi.on("tool_call", (event) => {
    if (event.toolName === "edit" || event.toolName === "write") {
      const path = String((event.input as { path?: unknown }).path ?? "");
      if (!path || !path.endsWith(".org")) return undefined;
      const check = runGuard(["--path", path]);
      if (!check.allowed) return { block: true, reason: check.reason };
    } else if (event.toolName === "bash") {
      const command = String((event.input as { command?: unknown }).command ?? "");
      if (!command || !command.includes(".org")) return undefined;
      const check = runGuard(["--command", command]);
      if (!check.allowed) return { block: true, reason: check.reason };
    }
    return undefined;
  });
}
