import { createSeed } from "@/content/admin/seed";
import type { Agent } from "@/content/admin/types";
import { DEMO_STORAGE_KEY } from "@/lib/admin/persistence";

export const PUBLIC_REF_STORAGE_KEY = "hasta-public-ref";

export type ActiveReferral = {
  code: string;
  agentId: string;
  name: string;
};

const REF_CODE_PATTERN = /^HASTA-[A-Z0-9-]{2,20}$/;

function knownAgents(): Agent[] {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { agents?: Agent[] };
        if (Array.isArray(parsed?.agents)) return parsed.agents;
      }
    } catch {
      // Ignore corrupt browser demo storage on public routes and use seed agents.
    }
  }
  return createSeed().agents;
}

export function findActiveAgentByReferral(rawCode: string | null | undefined): ActiveReferral | null {
  const clean = (rawCode ?? "").trim().toUpperCase();
  if (!REF_CODE_PATTERN.test(clean)) return null;
  const match = knownAgents().find(
    a => a.accountStatus === "ACTIVE" && a.code.trim().toUpperCase() === clean,
  );
  if (!match) return null;
  return { code: match.code, agentId: match.id, name: match.name };
}

export function readStoredReferral(): ActiveReferral | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PUBLIC_REF_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveReferral>;
    return findActiveAgentByReferral(parsed.code);
  } catch {
    return null;
  }
}

export function writeStoredReferral(ref: ActiveReferral | null): void {
  if (typeof window === "undefined") return;
  try {
    if (ref) window.sessionStorage.setItem(PUBLIC_REF_STORAGE_KEY, JSON.stringify(ref));
    else window.sessionStorage.removeItem(PUBLIC_REF_STORAGE_KEY);
  } catch {
    // Ignore storage unavailability on restricted browsers.
  }
}
