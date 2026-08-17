import type { ElectricalProject } from "../types/electrical";

export const STORAGE_KEY = "electrolab.project.v1";

export function isElectricalProject(value: unknown): value is ElectricalProject {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ElectricalProject>;
  return candidate.schemaVersion === "1.0.0" && typeof candidate.id === "string" && typeof candidate.name === "string" && Array.isArray(candidate.components) && Array.isArray(candidate.conductors) && !!candidate.settings;
}

export function saveProject(project: ElectricalProject) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...project, updatedAt: new Date().toISOString() }));
}

export function loadProject(): ElectricalProject | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try { const parsed: unknown = JSON.parse(raw); return isElectricalProject(parsed) ? parsed : null; } catch { return null; }
}

