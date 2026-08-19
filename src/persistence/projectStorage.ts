import type { ElectricalProject } from "../types/electrical";

export const STORAGE_KEY = "electrolab.project.v1";
export const PROJECTS_KEY = "electrolab.projects.v1";

export function isElectricalProject(value: unknown): value is ElectricalProject {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ElectricalProject>;
  return candidate.schemaVersion === "1.0.0" && typeof candidate.id === "string" && typeof candidate.name === "string" && Array.isArray(candidate.components) && Array.isArray(candidate.conductors) && !!candidate.settings;
}

export function saveProject(project: ElectricalProject) {
  const saved = { ...project, updatedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  const projects = loadProjects().filter((item) => item.id !== saved.id);
  localStorage.setItem(PROJECTS_KEY, JSON.stringify([saved, ...projects].slice(0, 100)));
}

export function loadProject(): ElectricalProject | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try { const parsed: unknown = JSON.parse(raw); return isElectricalProject(parsed) ? parsed : null; } catch { return null; }
}

export function loadProjects(): ElectricalProject[] {
  const raw = localStorage.getItem(PROJECTS_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isElectricalProject).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : [];
  } catch { return []; }
}

export function deleteSavedProject(projectId: string) {
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(loadProjects().filter((project) => project.id !== projectId)));
}
