"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useRef, useState } from "react";
import { COMPONENT_REGISTRY, createComponent } from "../src/features/components-library/registry";
import { createDemoProject } from "../src/features/projects/demoProject";
import { createPanelProject } from "../src/features/projects/panelProject";
import { createThreePhaseProject } from "../src/features/projects/threePhaseProject";
import { measureVoltage, simulateProject, type CircuitEndpoint } from "../src/electrical-engine/simulation";
import { deleteSavedProject, loadProject, loadProjects, saveProject } from "../src/persistence/projectStorage";
import type { ComponentType, ElectricalConductor, ElectricalProject, SimulationFinding, SimulationResult, TerminalDefinition } from "../src/types/electrical";

type ToolMode = "move" | "wire" | "probe";
type WireKind = "line" | "neutral" | "ground" | "return";
type ContextMenuState = { x: number; y: number; kind: "component" | "wire"; id: string };
type ApplianceLoad = { id: string; name: string; watts: number; voltage: 120 | 220; icon: string };
const DEVICE_WIDTH = 164;
const DEVICE_HEIGHT = 158;
const componentImage = (type: ComponentType) => `${import.meta.env.BASE_URL}components/${type}.webp`;
const SWITCHABLE_TYPES: ComponentType[] = ["switch", "switch-3way", "switch-4way", "switch-double", "switch-2p", "dimmer", "motion-switch", "switch-double-3way", "selector", "breaker", "breaker-2p", "breaker-3p", "breaker-panel", "rcd", "fuse", "contactor", "pushbutton-no", "pushbutton-green", "emergency-stop", "relay", "aux-contactor", "intermediate-relay", "timer-on", "limit-switch", "float-switch", "proximity-sensor", "overload-relay", "motor-protector", "mccb"];
const LIGHT_TYPES: ComponentType[] = ["lamp", "lamp-led", "ceiling-light", "downlight", "floodlight", "led-strip", "emergency-light", "pilot-red", "pilot-green", "fluorescent"];
const OUTLET_TYPES: ComponentType[] = ["outlet", "outlet-220", "outlet-duplex", "outlet-gfci", "outlet-usb", "outlet-240-industrial", "outlet-3p"];
const MEASUREMENT_TYPES: ComponentType[] = ["voltmeter", "ammeter", "current-transformer", "energy-meter-1p", "energy-meter-3p"];
const APPLIANCE_LOADS: ApplianceLoad[] = [
  { id: "refrigerator", name: "Nevera", watts: 180, voltage: 120, icon: "❄" },
  { id: "television", name: "Televisor", watts: 120, voltage: 120, icon: "▣" },
  { id: "computer", name: "Computador", watts: 350, voltage: 120, icon: "⌨" },
  { id: "microwave", name: "Microondas", watts: 1500, voltage: 120, icon: "◫" },
  { id: "washer", name: "Lavadora", watts: 700, voltage: 120, icon: "◉" },
  { id: "coffee-maker", name: "Cafetera", watts: 1200, voltage: 120, icon: "♨" },
  { id: "iron", name: "Plancha", watts: 1400, voltage: 120, icon: "△" },
  { id: "vacuum", name: "Aspiradora", watts: 1200, voltage: 120, icon: "◎" },
  { id: "air-conditioner", name: "Aire acondicionado", watts: 1800, voltage: 220, icon: "❅" },
  { id: "dryer", name: "Secadora", watts: 3000, voltage: 220, icon: "◌" },
  { id: "water-heater", name: "Calentador", watts: 3500, voltage: 220, icon: "♨" },
];
const WIRE_TYPES: Record<WireKind, { label: string; short: string; color: string; hint: string }> = {
  line: { label: "Fase", short: "L", color: "#e53935", hint: "Conductor activo" },
  neutral: { label: "Neutro", short: "N", color: "#1877f2", hint: "Retorno de alimentación" },
  ground: { label: "Tierra", short: "PE", color: "#94c11f", hint: "Protección" },
  return: { label: "Retorno", short: "R", color: "#f59e0b", hint: "Salida del interruptor" },
};

function newProject(): ElectricalProject {
  return { schemaVersion: "1.0.0", id: crypto.randomUUID(), name: "Nuevo banco de trabajo", projectType: "free", settings: { voltage: 120, frequency: 60 }, components: [], conductors: [], updatedAt: new Date().toISOString() };
}

function deviceDimensions(type: ComponentType) {
  if (type === "breaker-panel") return { width: 220, height: 280 };
  if (type === "terminal-block") return { width: 200, height: 158 };
  return { width: DEVICE_WIDTH, height: DEVICE_HEIGHT };
}

function terminalPoint(component: ElectricalProject["components"][number], terminal: TerminalDefinition) {
  const scale = component.scale ?? 1;
  const dimensions = deviceDimensions(component.type);
  const sameSide = COMPONENT_REGISTRY[component.type].terminals.filter((item) => item.side === terminal.side);
  const index = sameSide.findIndex((item) => item.id === terminal.id);
  const verticalGap = dimensions.height / (sameSide.length + 1);
  const horizontalGap = dimensions.width / (sameSide.length + 1);
  if (terminal.side === "left") return { x: component.x, y: component.y + verticalGap * (index + 1) * scale };
  if (terminal.side === "right") return { x: component.x + dimensions.width * scale, y: component.y + verticalGap * (index + 1) * scale };
  if (terminal.side === "top") return { x: component.x + horizontalGap * (index + 1) * scale, y: component.y };
  return { x: component.x + horizontalGap * (index + 1) * scale, y: component.y + dimensions.height * scale };
}

function terminalAllowed(kind: WireKind, terminal: TerminalDefinition) {
  if (kind === "ground") return terminal.role === "ground" || terminal.role === "node";
  if (kind === "neutral") return ["neutral", "load", "node"].includes(terminal.role);
  return !["neutral", "ground"].includes(terminal.role);
}

function wireKind(wire: ElectricalConductor): WireKind {
  if (wire.function) return wire.function;
  if (wire.color.toLowerCase() === "#1877f2" || wire.label.toLowerCase().includes("neutro")) return "neutral";
  if (wire.label.toLowerCase().includes("tierra")) return "ground";
  if (wire.label.toLowerCase().includes("retorno")) return "return";
  return "line";
}

function curvePath(from: { x: number; y: number }, to: { x: number; y: number }) {
  const bend = Math.max(70, Math.abs(to.x - from.x) * 0.45);
  return `M ${from.x} ${from.y} C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`;
}

export default function ElectroLab() {
  const [project, setProject] = useState<ElectricalProject>(() => createDemoProject());
  const [mode, setMode] = useState<ToolMode>("move");
  const [wireType, setWireType] = useState<WireKind>("line");
  const [wireStart, setWireStart] = useState<{ componentId: string; terminalId: string } | null>(null);
  const [wirePointer, setWirePointer] = useState<{ x: number; y: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [simulationActive, setSimulationActive] = useState(false);
  const [events, setEvents] = useState<SimulationFinding[]>([]);
  const [undoStack, setUndoStack] = useState<ElectricalProject[]>([]);
  const [redoStack, setRedoStack] = useState<ElectricalProject[]>([]);
  const [showGuide, setShowGuide] = useState(true);
  const [activeProbe, setActiveProbe] = useState<"black" | "red">("black");
  const [meterProbes, setMeterProbes] = useState<{ black: CircuitEndpoint | null; red: CircuitEndpoint | null }>({ black: null, red: null });
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [librarySearch, setLibrarySearch] = useState("");
  const [showLiveWires, setShowLiveWires] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [snapSize, setSnapSize] = useState(10);
  const [showProjects, setShowProjects] = useState(false);
  const [savedProjects, setSavedProjects] = useState<ElectricalProject[]>([]);
  const workbenchRef = useRef<HTMLDivElement>(null);

  useEffect(() => { const timer = window.setTimeout(() => setProject(loadProject() ?? createDemoProject()), 0); return () => window.clearTimeout(timer); }, []);
  useEffect(() => { const timer = window.setTimeout(() => saveProject(project), 250); return () => window.clearTimeout(timer); }, [project]);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setWireStart(null); setWirePointer(null); }
      if ((event.key === "Delete" || event.key === "Backspace") && !(event.target instanceof HTMLInputElement)) deleteSelection();
      if (selectedId && mode === "move" && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key) && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement)) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        commit((current) => ({ ...current, components: current.components.map((component) => component.id === selectedId ? { ...component, x: Math.max(0, component.x + dx), y: Math.max(0, component.y + dy) } : component) }));
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });
  useEffect(() => {
    const closeMenu = () => setContextMenu(null);
    window.addEventListener("click", closeMenu);
    window.addEventListener("blur", closeMenu);
    return () => { window.removeEventListener("click", closeMenu); window.removeEventListener("blur", closeMenu); };
  }, []);

  const result: SimulationResult | null = useMemo(() => simulationActive ? simulateProject(project) : null, [project, simulationActive]);
  const selected = project.components.find((item) => item.id === selectedId) ?? null;
  const selectedWire = project.conductors.find((item) => item.id === selectedWireId) ?? null;
  const multimeter = project.components.find((item) => item.type === "multimeter") ?? null;
  const meterReading = useMemo(() => measureVoltage(project, meterProbes.black, meterProbes.red), [project, meterProbes]);
  const groups = useMemo(() => Object.values(COMPONENT_REGISTRY).filter((item) => `${item.displayName} ${item.category}`.toLowerCase().includes(librarySearch.toLowerCase())).reduce<Record<string, typeof COMPONENT_REGISTRY[ComponentType][]>>((all, item) => { (all[item.category] ??= []).push(item); return all; }, {}), [librarySearch]);
  const draftStart = useMemo(() => {
    if (!wireStart) return null;
    const component = project.components.find((item) => item.id === wireStart.componentId);
    if (!component) return null;
    const terminal = COMPONENT_REGISTRY[component.type].terminals.find((item) => item.id === wireStart.terminalId);
    return terminal ? terminalPoint(component, terminal) : null;
  }, [project, wireStart]);

  function logFindings(findings: SimulationFinding[]) {
    setEvents((current) => [...findings.filter((finding) => finding.severity !== "info"), ...current].slice(0, 30));
  }

  function dismissEvent(eventIndex: number) {
    setEvents((current) => current.filter((_, index) => index !== eventIndex));
  }

  function commit(change: (current: ElectricalProject) => ElectricalProject) {
    setUndoStack((current) => [...current, project]);
    setRedoStack([]);
    let next = { ...change(project), updatedAt: new Date().toISOString() };
    if (simulationActive) {
      const analysis = simulateProject(next);
      logFindings(analysis.findings);
      if (analysis.shouldTripBreakerIds.length) next = { ...next, components: next.components.map((component) => analysis.shouldTripBreakerIds.includes(component.id) ? { ...component, properties: { ...component.properties, closed: false, tripped: true } } : component) };
    }
    setProject(next);
  }

  function undo() { const previous = undoStack.at(-1); if (!previous) return; setUndoStack((all) => all.slice(0, -1)); setRedoStack((all) => [...all, project]); setProject(previous); }
  function redo() { const next = redoStack.at(-1); if (!next) return; setRedoStack((all) => all.slice(0, -1)); setUndoStack((all) => [...all, project]); setProject(next); }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (mode !== "move") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(18, Math.round((event.clientX - rect.left + event.currentTarget.scrollLeft - DEVICE_WIDTH / 2) / snapSize) * snapSize);
    const y = Math.max(54, Math.round((event.clientY - rect.top + event.currentTarget.scrollTop - DEVICE_HEIGHT / 2) / snapSize) * snapSize);
    const type = event.dataTransfer.getData("application/electrolab-type") as ComponentType;
    const movingId = event.dataTransfer.getData("application/electrolab-component");
    if (type && COMPONENT_REGISTRY[type]) { const component = createComponent(type, x, y); commit((current) => ({ ...current, components: [...current.components, component] })); setSelectedId(component.id); }
    if (movingId) commit((current) => ({ ...current, components: current.components.map((component) => component.id === movingId ? { ...component, x, y } : component) }));
  }

  function validateTerminal(componentId: string, terminalId: string) {
    if (mode !== "wire") return;
    const component = project.components.find((item) => item.id === componentId)!;
    const terminal = COMPONENT_REGISTRY[component.type].terminals.find((item) => item.id === terminalId)!;
    if (!terminalAllowed(wireType, terminal)) {
      setEvents((current) => [{ code: "INVALID_TERMINAL_CONNECTION", title: "Borne incompatible", explanation: `${WIRE_TYPES[wireType].label} no puede conectarse al borne ${terminal.label}.`, severity: "error", componentId, timestamp: new Date().toISOString() }, ...current].slice(0, 30));
      return false;
    }
    return true;
  }

  function beginWire(event: React.PointerEvent<HTMLButtonElement>, componentId: string, terminalId: string) {
    event.preventDefault(); event.stopPropagation();
    if (!validateTerminal(componentId, terminalId)) return;
    setWireStart({ componentId, terminalId });
    const rect = workbenchRef.current?.getBoundingClientRect();
    if (rect) setWirePointer({ x: event.clientX - rect.left + workbenchRef.current!.scrollLeft, y: event.clientY - rect.top + workbenchRef.current!.scrollTop });
  }

  function finishWire(event: React.PointerEvent<HTMLButtonElement>, componentId: string, terminalId: string) {
    event.preventDefault(); event.stopPropagation();
    if (!wireStart || !validateTerminal(componentId, terminalId)) { setWireStart(null); setWirePointer(null); return; }
    if (wireStart.componentId === componentId && wireStart.terminalId === terminalId) { setWireStart(null); setWirePointer(null); return; }
    const startComponent = project.components.find((item) => item.id === wireStart.componentId)!;
    const startTerminal = COMPONENT_REGISTRY[startComponent.type].terminals.find((item) => item.id === wireStart.terminalId)!;
    if (!terminalAllowed(wireType, startTerminal)) { setWireStart(null); setWirePointer(null); return; }
    const definition = WIRE_TYPES[wireType];
    const wire: ElectricalConductor = { id: crypto.randomUUID(), from: wireStart, to: { componentId, terminalId }, color: definition.color, gaugeAwg: 12, material: "copper", label: `${definition.label} ${definition.short}`, function: wireType };
    commit((current) => ({ ...current, conductors: [...current.conductors, wire] }));
    setWireStart(null); setWirePointer(null); setSelectedId(null); setSelectedWireId(wire.id);
  }

  function toggleDevice(componentId: string) {
    commit((current) => ({ ...current, components: current.components.map((component) => {
      if (component.id !== componentId || !SWITCHABLE_TYPES.includes(component.type)) return component;
      if (component.properties.tripped === true) return component;
      if (["switch-3way", "switch-4way", "switch-double-3way"].includes(component.type)) return { ...component, properties: { ...component.properties, position: component.properties.position === 1 ? 2 : 1 } };
      return { ...component, properties: { ...component.properties, closed: component.properties.closed !== true } };
    }) }));
  }

  function placeProbe(componentId: string, terminalId: string) {
    const endpoint = { componentId, terminalId };
    setMeterProbes((current) => ({ ...current, [activeProbe]: endpoint }));
    setActiveProbe((current) => current === "black" ? "red" : "black");
  }

  function endpointPoint(endpoint: CircuitEndpoint | null) {
    if (!endpoint) return null;
    const component = project.components.find((item) => item.id === endpoint.componentId);
    const terminal = component && COMPONENT_REGISTRY[component.type].terminals.find((item) => item.id === endpoint.terminalId);
    return component && terminal ? terminalPoint(component, terminal) : null;
  }

  function runSimulation() {
    if (simulationActive) { setSimulationActive(false); return; }
    const analysis = simulateProject(project); logFindings(analysis.findings);
    if (analysis.shouldTripBreakerIds.length) setProject((current) => ({ ...current, components: current.components.map((component) => analysis.shouldTripBreakerIds.includes(component.id) ? { ...component, properties: { ...component.properties, closed: false, tripped: true } } : component) }));
    setSimulationActive(true);
  }

  function resetBreakers() { commit((current) => ({ ...current, components: current.components.map((component) => ["breaker", "breaker-2p", "breaker-3p", "breaker-panel", "rcd", "overload-relay", "motor-protector", "mccb"].includes(component.type) ? { ...component, properties: { ...component.properties, tripped: false, closed: true } } : component) })); }
  function openContextMenu(event: React.MouseEvent, kind: ContextMenuState["kind"], id: string) {
    event.preventDefault(); event.stopPropagation();
    if (kind === "component") { setSelectedId(id); setSelectedWireId(null); } else { setSelectedWireId(id); setSelectedId(null); }
    setContextMenu({ x: Math.min(event.clientX, window.innerWidth - 250), y: Math.min(event.clientY, window.innerHeight - 470), kind, id });
  }
  function deleteItem(kind: ContextMenuState["kind"], id: string) {
    if (kind === "component") commit((current) => ({ ...current, components: current.components.filter((item) => item.id !== id), conductors: current.conductors.filter((wire) => wire.from.componentId !== id && wire.to.componentId !== id) }));
    else commit((current) => ({ ...current, conductors: current.conductors.filter((wire) => wire.id !== id) }));
    setSelectedId(null); setSelectedWireId(null); setContextMenu(null);
  }
  function deleteSelection() {
    if (selectedId) commit((current) => ({ ...current, components: current.components.filter((item) => item.id !== selectedId), conductors: current.conductors.filter((wire) => wire.from.componentId !== selectedId && wire.to.componentId !== selectedId) }));
    else if (selectedWireId) commit((current) => ({ ...current, conductors: current.conductors.filter((wire) => wire.id !== selectedWireId) }));
    setSelectedId(null); setSelectedWireId(null);
  }
  function duplicateSelected() { if (!selected) return; const copy = { ...selected, id: crypto.randomUUID(), x: selected.x + 28, y: selected.y + 28, properties: { ...selected.properties } }; commit((current) => ({ ...current, components: [...current.components, copy] })); setSelectedId(copy.id); }
  function patchSelected(key: string, value: number | string | boolean) { if (!selected) return; commit((current) => ({ ...current, components: current.components.map((item) => item.id === selected.id ? { ...item, properties: { ...item.properties, [key]: value } } : item) })); }
  function patchScale(scale: number) { if (!selected) return; commit((current) => ({ ...current, components: current.components.map((item) => item.id === selected.id ? { ...item, scale } : item) })); }
  function patchComponentScale(componentId: string, delta: number) { commit((current) => ({ ...current, components: current.components.map((item) => item.id === componentId ? { ...item, scale: Math.max(0.4, Math.min(1.8, Math.round(((item.scale ?? 1) + delta) * 20) / 20)) } : item) })); }
  function patchComponentProperty(componentId: string, key: string, value: number | string | boolean) { commit((current) => ({ ...current, components: current.components.map((item) => item.id === componentId ? { ...item, properties: { ...item.properties, [key]: value } } : item) })); }
  function patchWire(values: Partial<ElectricalConductor>) { if (!selectedWire) return; commit((current) => ({ ...current, conductors: current.conductors.map((wire) => wire.id === selectedWire.id ? { ...wire, ...values } : wire) })); }

  function alignSelected(axis: "x" | "y") {
    if (!selected) return;
    const peers = project.components.filter((component) => component.id !== selected.id);
    const coordinate = peers.length ? peers.reduce((closest, component) => Math.abs(component[axis] - selected[axis]) < Math.abs(closest[axis] - selected[axis]) ? component : closest)[axis] : Math.round(selected[axis] / snapSize) * snapSize;
    commit((current) => ({ ...current, components: current.components.map((component) => component.id === selected.id ? { ...component, [axis]: coordinate } : component) }));
    setContextMenu(null);
  }

  function connectAppliance(componentId: string, appliance: ApplianceLoad | null) {
    commit((current) => ({ ...current, components: current.components.map((component) => component.id === componentId ? { ...component, properties: { ...component.properties, applianceId: appliance?.id ?? "", applianceName: appliance?.name ?? "", applianceIcon: appliance?.icon ?? "", watts: appliance?.watts ?? 0 } } : component) }));
    setContextMenu(null);
  }

  function openProjectsLibrary() { setSavedProjects(loadProjects()); setShowProjects(true); }
  function saveCurrentProject() {
    saveProject(project); setSavedProjects(loadProjects());
    setEvents((current) => [{ code: "PROJECT_SAVED", title: "Proyecto guardado", explanation: `${project.name} quedó disponible en Mis proyectos.`, severity: "suggestion", timestamp: new Date().toISOString() }, ...current].slice(0, 30));
  }
  function restoreProject(saved: ElectricalProject) { setProject(saved); setSelectedId(null); setSelectedWireId(null); setSimulationActive(false); setShowProjects(false); }
  function removeSavedProject(projectId: string) { deleteSavedProject(projectId); setSavedProjects(loadProjects()); }
  function downloadBlob(filename: string, content: BlobPart, type: string) { const url = URL.createObjectURL(new Blob([content], { type })); const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
  const safeFilename = (name: string) => name.trim().replace(/[^a-z0-9áéíóúñ_-]+/gi, "-").replace(/^-|-$/g, "") || "electrolab";
  const escapeXml = (value: string) => value.replace(/[<>&"']/g, (character) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[character]!);
  function exportJson(target: ElectricalProject) { downloadBlob(`${safeFilename(target.name)}.electrolab.json`, JSON.stringify(target, null, 2), "application/json"); }
  function projectSvg(target: ElectricalProject) {
    const width = Math.max(1200, ...target.components.map((component) => component.x + deviceDimensions(component.type).width * (component.scale ?? 1) + 80));
    const height = Math.max(800, ...target.components.map((component) => component.y + deviceDimensions(component.type).height * (component.scale ?? 1) + 100));
    const wires = target.conductors.map((wire) => { const fromComponent = target.components.find((item) => item.id === wire.from.componentId); const toComponent = target.components.find((item) => item.id === wire.to.componentId); if (!fromComponent || !toComponent) return ""; const fromTerminal = COMPONENT_REGISTRY[fromComponent.type].terminals.find((item) => item.id === wire.from.terminalId); const toTerminal = COMPONENT_REGISTRY[toComponent.type].terminals.find((item) => item.id === wire.to.terminalId); if (!fromTerminal || !toTerminal) return ""; const from = terminalPoint(fromComponent, fromTerminal); const to = terminalPoint(toComponent, toTerminal); return `<path d="${curvePath(from, to)}" fill="none" stroke="${wire.color}" stroke-width="4" stroke-linecap="round"/><text x="${(from.x + to.x) / 2}" y="${(from.y + to.y) / 2 - 7}" fill="#333" font-size="10">${escapeXml(wire.label)}</text>`; }).join("");
    const devices = target.components.map((component) => { const dimensions = deviceDimensions(component.type); const scale = component.scale ?? 1; const name = String(component.properties.label ?? COMPONENT_REGISTRY[component.type].displayName); const appliance = String(component.properties.applianceName ?? ""); return `<g transform="translate(${component.x} ${component.y})"><rect width="${dimensions.width * scale}" height="${dimensions.height * scale}" rx="8" fill="#f4f6f8" stroke="#263746" stroke-width="2"/><text x="${dimensions.width * scale / 2}" y="${dimensions.height * scale / 2}" text-anchor="middle" fill="#17212b" font-size="12" font-weight="700">${escapeXml(name)}</text>${appliance ? `<text x="${dimensions.width * scale / 2}" y="${dimensions.height * scale / 2 + 18}" text-anchor="middle" fill="#167744" font-size="9">${escapeXml(appliance)} · ${Number(component.properties.watts ?? 0)} W</text>` : ""}</g>`; }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#fff"/><defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="#dce2e6" stroke-width="1"/></pattern></defs><rect width="100%" height="100%" fill="url(#grid)"/><text x="35" y="35" font-family="Arial" font-size="20" font-weight="700">${escapeXml(target.name)}</text>${wires}${devices}<text x="35" y="${height - 25}" font-family="Arial" font-size="10" fill="#52616e">ElectroLab · ${escapeXml(new Date(target.updatedAt).toLocaleString("es-CO"))}</text></svg>`;
  }
  function exportSvg(target: ElectricalProject) { downloadBlob(`${safeFilename(target.name)}.svg`, projectSvg(target), "image/svg+xml"); }
  async function exportPdf(target: ElectricalProject) {
    const { jsPDF } = await import("jspdf"); const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a3" }); const pageWidth = doc.internal.pageSize.getWidth(); const pageHeight = doc.internal.pageSize.getHeight();
    const maxX = Math.max(1000, ...target.components.map((component) => component.x + deviceDimensions(component.type).width * (component.scale ?? 1))); const maxY = Math.max(650, ...target.components.map((component) => component.y + deviceDimensions(component.type).height * (component.scale ?? 1))); const scale = Math.min((pageWidth - 24) / maxX, (pageHeight - 34) / maxY);
    doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.text(target.name, 12, 12); doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.text(`${target.settings.voltage} V · ${target.settings.frequency} Hz · ${target.components.length} equipos · ${target.conductors.length} conductores`, 12, 18);
    for (const wire of target.conductors) { const fromComponent = target.components.find((item) => item.id === wire.from.componentId); const toComponent = target.components.find((item) => item.id === wire.to.componentId); if (!fromComponent || !toComponent) continue; const fromTerminal = COMPONENT_REGISTRY[fromComponent.type].terminals.find((item) => item.id === wire.from.terminalId); const toTerminal = COMPONENT_REGISTRY[toComponent.type].terminals.find((item) => item.id === wire.to.terminalId); if (!fromTerminal || !toTerminal) continue; const from = terminalPoint(fromComponent, fromTerminal); const to = terminalPoint(toComponent, toTerminal); const color = wire.color.replace("#", ""); doc.setDrawColor(Number.parseInt(color.slice(0, 2), 16), Number.parseInt(color.slice(2, 4), 16), Number.parseInt(color.slice(4, 6), 16)); doc.setLineWidth(0.7); doc.line(12 + from.x * scale, 24 + from.y * scale, 12 + to.x * scale, 24 + to.y * scale); }
    for (const component of target.components) { const dimensions = deviceDimensions(component.type); const width = dimensions.width * (component.scale ?? 1) * scale; const height = dimensions.height * (component.scale ?? 1) * scale; const x = 12 + component.x * scale; const y = 24 + component.y * scale; doc.setFillColor(244, 246, 248); doc.setDrawColor(38, 55, 70); doc.roundedRect(x, y, width, height, 1.5, 1.5, "FD"); doc.setTextColor(24, 33, 42); doc.setFontSize(Math.max(5, Math.min(8, width / 12))); doc.text(String(component.properties.label ?? COMPONENT_REGISTRY[component.type].displayName), x + width / 2, y + height / 2, { align: "center", maxWidth: width - 3 }); const appliance = String(component.properties.applianceName ?? ""); if (appliance) { doc.setTextColor(20, 120, 70); doc.setFontSize(5); doc.text(`${appliance} · ${Number(component.properties.watts ?? 0)} W`, x + width / 2, y + height / 2 + 5, { align: "center" }); } }
    doc.setDrawColor(60, 75, 87); doc.rect(pageWidth - 93, pageHeight - 20, 81, 12); doc.setFontSize(7); doc.setTextColor(30, 40, 50); doc.text("PLANO ELÉCTRICO · ELECTROLAB", pageWidth - 90, pageHeight - 15); doc.setFontSize(6); doc.text(new Date(target.updatedAt).toLocaleString("es-CO"), pageWidth - 90, pageHeight - 11); doc.save(`${safeFilename(target.name)}.pdf`);
  }

  const statusText = !simulationActive ? "LISTO" : result?.status === "healthy" ? "ENERGIZADO" : result?.status === "fault" ? "CORTOCIRCUITO" : "CIRCUITO ABIERTO";
  const meterCom = multimeter ? terminalPoint(multimeter, COMPONENT_REGISTRY.multimeter.terminals.find((terminal) => terminal.id === "COM")!) : null;
  const meterV = multimeter ? terminalPoint(multimeter, COMPONENT_REGISTRY.multimeter.terminals.find((terminal) => terminal.id === "V")!) : null;
  const blackProbePoint = endpointPoint(meterProbes.black);
  const redProbePoint = endpointPoint(meterProbes.red);

  return <main className={`lab-app ${events.length ? "has-events" : ""}`}>
    <header className="lab-header">
      <div className="lab-logo"><span>⚡</span><div><strong>ElectroLab</strong><small>Diseño y verificación eléctrica</small></div></div>
      <div className="project-name"><span>PROYECTO</span><input value={project.name} aria-label="Nombre del proyecto" onChange={(event) => setProject((current) => ({ ...current, name: event.target.value }))} /></div>
      <div className="header-actions"><button onClick={() => { saveCurrentProject(); commit(() => newProject()); setSimulationActive(false); }}>Nuevo</button><button className="save-project" onClick={saveCurrentProject}>Guardar</button><button className="my-projects" onClick={openProjectsLibrary}>Mis proyectos</button><button className="panel-template" onClick={() => { commit(() => createPanelProject()); setSimulationActive(false); }}>Tablero de breakers</button><button className="three-phase-template" onClick={() => { commit(() => createThreePhaseProject()); setSimulationActive(false); setMeterProbes({ black: null, red: null }); }}>Trifásico 220 V</button><button onClick={() => { commit(() => createDemoProject()); setSimulationActive(false); }}>Circuito simple</button><button onClick={undo} disabled={!undoStack.length}>↶</button><button onClick={redo} disabled={!redoStack.length}>↷</button><button onClick={() => setShowGuide(true)}>Ayuda</button></div>
      <button className={simulationActive ? "sim-stop" : "sim-start"} onClick={runSimulation}>{simulationActive ? "■ DETENER" : "▶ ENERGIZAR"}</button>
      <button className="panic" onClick={() => { setSimulationActive(false); setWireStart(null); }}>PARADA</button>
    </header>

    <section className={`lab-workspace ${leftCollapsed ? "left-collapsed" : ""} ${rightCollapsed ? "right-collapsed" : ""}`}>
      <aside className="parts-drawer">
        <button className="panel-collapse collapse-left" aria-label="Ocultar panel de componentes" onClick={() => setLeftCollapsed(true)}>‹</button>
        <div className="drawer-title"><div><small>INVENTARIO IEC</small><h2>Componentes</h2></div><span>{Object.keys(COMPONENT_REGISTRY).length}</span></div>
        <p>Arrastra el equipo al banco cuando estés en modo <b>Mover</b>.</p>
        <input className="library-search" value={librarySearch} onChange={(event) => setLibrarySearch(event.target.value)} placeholder="Buscar equipo…" aria-label="Buscar componente" />
        {Object.entries(groups).map(([category, items]) => <section className="parts-group" key={category}><h3>{category}</h3><div className="parts-grid">{items.map((item) => <button className="part-card" key={item.type} draggable={mode === "move"} onDragStart={(event) => event.dataTransfer.setData("application/electrolab-type", item.type)}><img src={componentImage(item.type)} alt="" /><span>{item.displayName}</span><small>ARRASTRAR</small></button>)}</div></section>)}
      </aside>

      {leftCollapsed && <button className="panel-reveal reveal-left" aria-label="Mostrar panel de componentes" onClick={() => setLeftCollapsed(false)}>›</button>}

      <section className="bench-column">
        <div className="bench-tools">
          <div className="mode-switch" aria-label="Modo de trabajo"><button className={mode === "move" ? "active" : ""} onClick={() => { setMode("move"); setWireStart(null); setWirePointer(null); }}><span>✥</span><b>Mover equipos</b><small>Arrastrar y ordenar</small></button><button className={mode === "wire" ? "active" : ""} onClick={() => setMode("wire")}><span>⌁</span><b>Cablear</b><small>Arrastrar entre bornes</small></button><button disabled={!multimeter} className={mode === "probe" ? "active" : ""} onClick={() => { setMode("probe"); setWireStart(null); setWirePointer(null); }}><span>V</span><b>Medir</b><small>{multimeter ? "Colocar puntas" : "Añade multímetro"}</small></button></div>
          <div className="precision-tools"><small>PRECISIÓN</small><div><button className={snapSize === 1 ? "active" : ""} onClick={() => setSnapSize(1)}>Libre</button><button className={snapSize === 5 ? "active" : ""} onClick={() => setSnapSize(5)}>5 px</button><button className={snapSize === 10 ? "active" : ""} onClick={() => setSnapSize(10)}>10 px</button></div><span>Flechas: 1 px · Mayús: 10 px</span></div>
          <div className={`wire-selector ${mode !== "wire" ? "disabled" : ""}`}>{(Object.entries(WIRE_TYPES) as [WireKind, typeof WIRE_TYPES[WireKind]][]).map(([kind, info]) => <button key={kind} disabled={mode !== "wire"} className={wireType === kind ? "active" : ""} onClick={() => { setWireType(kind); setWireStart(null); }}><i style={{ background: info.color }} /><span><b>{info.short}</b>{info.label}</span></button>)}</div>
          <div className="bench-status"><small>ESTADO</small><strong className={`state-${result?.status ?? "idle"}`}>{statusText}</strong>{simulationActive && <button className="wire-visibility" onClick={() => setShowLiveWires((value) => !value)}>{showLiveWires ? "Ocultar cables" : "Mostrar cables"}</button>}</div>
        </div>

        <div ref={workbenchRef} className={`workbench mode-${mode} ${simulationActive ? "simulation-active" : ""} ${simulationActive && !showLiveWires ? "wires-hidden" : ""}`} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop} onPointerMove={(event) => { if (!wireStart || !workbenchRef.current) return; const rect = workbenchRef.current.getBoundingClientRect(); setWirePointer({ x: event.clientX - rect.left + workbenchRef.current.scrollLeft, y: event.clientY - rect.top + workbenchRef.current.scrollTop }); }} onPointerUp={() => { if (wireStart) { setWireStart(null); setWirePointer(null); } }}>
          <div className="bench-instructions">{mode === "move" ? <><b>Modo Mover · ajuste {snapSize}px</b><span>Arrastra sobre la rejilla; selecciona y usa las flechas para corregir 1 píxel.</span></> : mode === "probe" ? <><b>Punta {activeProbe === "black" ? "COM negra" : "V roja"}</b><span>Haz clic en cualquier borne para medir tensión real.</span></> : wireStart ? <><b>Cable en mano</b><span>Mantén presionado, lleva el mouse a otro borne y suelta.</span></> : <><b>Modo Cablear · {WIRE_TYPES[wireType].label}</b><span>Presiona un borne, arrastra hasta el destino y suelta.</span></>}</div>
          <svg className="cable-layer" aria-label="Cables instalados">
            {project.conductors.map((wire) => {
              const fromComponent = project.components.find((item) => item.id === wire.from.componentId); const toComponent = project.components.find((item) => item.id === wire.to.componentId);
              if (!fromComponent || !toComponent) return null;
              const fromTerminal = COMPONENT_REGISTRY[fromComponent.type].terminals.find((item) => item.id === wire.from.terminalId)!; const toTerminal = COMPONENT_REGISTRY[toComponent.type].terminals.find((item) => item.id === wire.to.terminalId)!;
              const from = terminalPoint(fromComponent, fromTerminal); const to = terminalPoint(toComponent, toTerminal); const d = curvePath(from, to); const kind = wireKind(wire);
              return <g key={wire.id} role="button" tabIndex={0} aria-label={`Cable ${wire.label}`} className={`installed-wire ${selectedWireId === wire.id ? "cable-selected" : ""}`} onClick={() => { setSelectedWireId(wire.id); setSelectedId(null); }} onContextMenu={(event) => openContextMenu(event, "wire", wire.id)} onKeyDown={(event) => { if (event.key === "Enter") { setSelectedWireId(wire.id); setSelectedId(null); } }}><path className="cable-hit" d={d} /><path className="cable-shadow" d={d} /><path className={`cable cable-${kind} ${simulationActive && result?.status === "healthy" ? "live" : ""}`} style={{ stroke: wire.color }} d={d} /><text className="cable-label" x={(from.x + to.x) / 2} y={(from.y + to.y) / 2 - 9}>{WIRE_TYPES[kind].short}</text></g>;
            })}
            {draftStart && wirePointer && <g className="draft-cable"><path className="cable-shadow" d={curvePath(draftStart, wirePointer)} /><path className="cable draft" style={{ stroke: WIRE_TYPES[wireType].color }} d={curvePath(draftStart, wirePointer)} /></g>}
            {meterCom && blackProbePoint && <g className="meter-probe-line"><path className="meter-lead-shadow" d={curvePath(meterCom, blackProbePoint)} /><path className="meter-lead meter-lead-black" d={curvePath(meterCom, blackProbePoint)} /></g>}
            {meterV && redProbePoint && <g className="meter-probe-line"><path className="meter-lead-shadow" d={curvePath(meterV, redProbePoint)} /><path className="meter-lead meter-lead-red" d={curvePath(meterV, redProbePoint)} /></g>}
          </svg>

          {project.components.map((component) => {
            const definition = COMPONENT_REGISTRY[component.type]; const componentResult = result?.componentResults[component.id]; const applianceName = String(component.properties.applianceName ?? ""); const applianceIcon = String(component.properties.applianceIcon ?? "⌁");
            const lampOn = LIGHT_TYPES.includes(component.type) && componentResult?.energized; const running = ["motor-1p", "motor-3p", "motor-dc", "pump", "pump-3p"].includes(component.type) && componentResult?.energized; const outletOn = OUTLET_TYPES.includes(component.type) && componentResult?.energized; const tripped = component.properties.tripped === true; const canToggle = SWITCHABLE_TYPES.includes(component.type); const dimensions = deviceDimensions(component.type); const scale = component.scale ?? 1; const isCommutator = ["switch-3way", "switch-4way", "switch-double-3way"].includes(component.type); const isMeter = MEASUREMENT_TYPES.includes(component.type);
            const meterText = component.type === "voltmeter" ? `${componentResult?.voltage.toFixed(1) ?? "0.0"} V~` : component.type === "ammeter" ? `${componentResult?.current.toFixed(2) ?? "0.00"} A` : component.type === "current-transformer" ? `${componentResult?.current.toFixed(2) ?? "0.00"} A prim.` : component.type.startsWith("energy-meter") ? `${((componentResult?.power ?? 0) / 1000).toFixed(2)} kW · ${componentResult?.voltage.toFixed(0) ?? "0"} V` : "";
            return <article key={component.id} draggable={mode === "move"} onDragStart={(event) => { if (mode === "move") event.dataTransfer.setData("application/electrolab-component", component.id); }} onContextMenu={(event) => openContextMenu(event, "component", component.id)} className={`bench-device device-${component.type} ${selectedId === component.id ? "selected" : ""} ${lampOn ? "powered" : ""} ${running ? "running" : ""} ${outletOn ? "energized-device" : ""} ${tripped ? "tripped" : ""}`} style={{ left: component.x, top: component.y, width: dimensions.width, height: dimensions.height, transform: `scale(${scale})`, transformOrigin: "top left" }}>
              {selectedId === component.id && mode === "move" && <div className="device-scale-toolbar" draggable={false}><button title="Reducir" onClick={(event) => { event.stopPropagation(); patchComponentScale(component.id, -0.1); }}>−</button><b>{Math.round(scale * 100)}%</b><button title="Aumentar" onClick={(event) => { event.stopPropagation(); patchComponentScale(component.id, 0.1); }}>+</button></div>}
              <button className="device-body" onClick={() => { setSelectedId(component.id); setSelectedWireId(null); if (mode === "move" && canToggle) toggleDevice(component.id); if (component.type === "multimeter") setMode("probe"); }}><span className="device-glow" /><img src={componentImage(component.type)} alt={definition.displayName} />{outletOn && <i className="power-led" aria-label="Tomacorriente energizado" />}{applianceName && <span className={`appliance-badge ${outletOn ? "active" : ""}`} title={`${applianceName}: ${component.properties.watts} W`}><b>{applianceIcon}</b><small>{Number(component.properties.watts)} W</small></span>}{isMeter && <span className={`instrument-readout ${componentResult?.energized ? "active" : ""}`}>{simulationActive ? meterText : "—"}</span>}<span className="device-caption"><b>{String(component.properties.label ?? definition.displayName)}</b><small>{lampOn ? "ENCENDIDA" : running ? "EN MARCHA" : applianceName ? `${applianceName} · ${componentResult?.power.toFixed(0) ?? component.properties.watts} W` : outletOn ? `${componentResult?.voltage.toFixed(0)} V · ENERGIZADO` : isMeter ? (componentResult?.energized ? "MIDIENDO" : "SIN SEÑAL") : tripped ? "DISPARADO" : component.type === "switch-double" ? `1:${component.properties.closed ? "ON" : "OFF"} · 2:${component.properties.channel2 ? "ON" : "OFF"}` : isCommutator ? `POSICIÓN ${component.properties.position}` : canToggle ? (component.properties.closed ? "CERRADO" : "ABIERTO") : definition.displayName}</small></span></button>
              {component.type === "switch-double" ? <div className="dual-switch-actions"><button onClick={(event) => { event.stopPropagation(); toggleDevice(component.id); }}>TECLA 1</button><button onClick={(event) => { event.stopPropagation(); patchComponentProperty(component.id, "channel2", component.properties.channel2 !== true); }}>TECLA 2</button></div> : canToggle && <button draggable={false} className="physical-action" onClick={(event) => { event.stopPropagation(); toggleDevice(component.id); }}>{component.properties.tripped ? "RESTABLECER EN PANEL" : isCommutator ? `CAMBIAR A ${component.properties.position === 1 ? 2 : 1}` : component.properties.closed ? "ABRIR" : "CERRAR"}</button>}
              {definition.terminals.map((terminal) => { const unscaledPoint = (() => { const clone = { ...component, x: 0, y: 0, scale: 1 }; return terminalPoint(clone, terminal); })(); const isStart = wireStart?.componentId === component.id && wireStart.terminalId === terminal.id; const isProbe = meterProbes.black?.componentId === component.id && meterProbes.black.terminalId === terminal.id ? "probe-black" : meterProbes.red?.componentId === component.id && meterProbes.red.terminalId === terminal.id ? "probe-red" : ""; const allowed = terminalAllowed(wireType, terminal); return <button key={terminal.id} disabled={mode === "move"} className={`binding-post post-${terminal.role} post-${terminal.side} ${isStart ? "start" : ""} ${isProbe} ${mode === "wire" && !allowed ? "blocked" : ""}`} style={{ left: unscaledPoint.x, top: unscaledPoint.y }} onPointerDown={(event) => { if (mode === "wire") beginWire(event, component.id, terminal.id); else if (mode === "probe") { event.preventDefault(); event.stopPropagation(); placeProbe(component.id, terminal.id); } }} onPointerUp={(event) => { if (mode === "wire") finishWire(event, component.id, terminal.id); }}><b>{terminal.id === "G" ? "PE" : terminal.id}</b><span>{terminal.label}</span></button>; })}
            </article>;
          })}

          {!project.components.length && <div className="empty-bench"><img src={componentImage("ac-source")} alt="" /><div><h2>Banco vacío</h2><p>Arrastra una fuente y los equipos desde el almacén.</p></div></div>}
          {simulationActive && result?.status === "fault" && <div className="fault-alarm"><span>⚠</span><div><b>CORTOCIRCUITO DETECTADO</b><small>La protección abrió el circuito de forma automática.</small></div></div>}
        </div>
      </section>

      <aside className="expert-panel">
        <button className="panel-collapse collapse-right" aria-label="Ocultar panel técnico" onClick={() => setRightCollapsed(true)}>›</button>
        <div className="expert-title"><small>PANEL TÉCNICO</small><h2>{selected ? "Equipo seleccionado" : selectedWire ? "Cable seleccionado" : "Guía de conexión"}</h2></div>
        {!selected && !selectedWire && <><div className="connection-legend"><h3>Identificación de conductores</h3>{(Object.entries(WIRE_TYPES) as [WireKind, typeof WIRE_TYPES[WireKind]][]).map(([kind, info]) => <div key={kind}><i style={{ background: info.color }} /><b>{info.short}</b><span>{info.label}<small>{info.hint}</small></span></div>)}</div><div className="quick-help"><b>Para cablear</b><ol><li>Selecciona <strong>Cablear</strong>.</li><li>Elige Fase, Neutro, Tierra o Retorno.</li><li>Presiona un borne y arrastra hasta otro.</li></ol><p>Los aparatos no se mueven mientras cableas.</p></div></>}
        {selected && <div className="equipment-inspector"><div className="inspector-visual"><img src={componentImage(selected.type)} alt="" /><div><b>{COMPONENT_REGISTRY[selected.type].displayName}</b><span>{COMPONENT_REGISTRY[selected.type].category}</span></div></div><label className="scale-control"><span>Tamaño</span><div><input type="range" min="0.45" max="1.6" step="0.05" value={selected.scale ?? 1} onChange={(event) => patchScale(Number(event.target.value))} /><b>{Math.round((selected.scale ?? 1) * 100)}%</b></div></label>{Object.entries(selected.properties).map(([key, value]) => typeof value === "boolean" ? <label key={key}><span>{key}</span><button onClick={() => patchSelected(key, !value)}>{value ? "ACTIVO" : "INACTIVO"}</button></label> : <label key={key}><span>{key}</span><input type={typeof value === "number" ? "number" : "text"} value={String(value)} onChange={(event) => patchSelected(key, typeof value === "number" ? Number(event.target.value) : event.target.value)} /></label>)}{SWITCHABLE_TYPES.includes(selected.type) && <button className="big-action" onClick={() => toggleDevice(selected.id)}>{["switch-3way", "switch-4way"].includes(selected.type) ? `CAMBIAR A POSICIÓN ${selected.properties.position === 1 ? 2 : 1}` : selected.properties.closed ? "ABRIR EQUIPO" : "CERRAR EQUIPO"}</button>}<div className="panel-buttons"><button onClick={duplicateSelected}>Duplicar</button><button className="remove" onClick={deleteSelection}>Eliminar</button></div></div>}
        {selectedWire && <div className="wire-inspector"><div className="wire-sample" style={{ background: selectedWire.color }} /><label><span>Identificación</span><input value={selectedWire.label} onChange={(event) => patchWire({ label: event.target.value })} /></label><label><span>Color</span><input type="color" value={selectedWire.color} onChange={(event) => patchWire({ color: event.target.value })} /></label><label><span>Calibre AWG</span><input type="number" value={selectedWire.gaugeAwg} onChange={(event) => patchWire({ gaugeAwg: Number(event.target.value) })} /></label><label><span>Material</span><select value={selectedWire.material} onChange={(event) => patchWire({ material: event.target.value as "copper" | "aluminum" })}><option value="copper">Cobre</option><option value="aluminum">Aluminio</option></select></label><button className="remove full" onClick={deleteSelection}>Retirar cable</button></div>}
        {multimeter && <div className="meter-panel"><div className="meter-screen"><small>MULTÍMETRO · V~</small><strong>{meterReading === null ? "OL" : meterReading.toFixed(1)}</strong><span>{meterReading === null ? "Coloca ambas puntas" : "V AC"}</span></div><div className="probe-controls"><button className={activeProbe === "black" ? "active black" : "black"} onClick={() => { setMode("probe"); setActiveProbe("black"); }}>COM · NEGRA</button><button className={activeProbe === "red" ? "active red" : "red"} onClick={() => { setMode("probe"); setActiveProbe("red"); }}>V · ROJA</button></div><p>{meterProbes.black ? `${meterProbes.black.componentId} / ${meterProbes.black.terminalId}` : "Punta negra sin colocar"}<br />{meterProbes.red ? `${meterProbes.red.componentId} / ${meterProbes.red.terminalId}` : "Punta roja sin colocar"}</p><button className="clear-probes" onClick={() => setMeterProbes({ black: null, red: null })}>Retirar puntas</button></div>}
        <div className="live-readings"><h3>Medición del sistema</h3><div><span>Tensión</span><b>{simulationActive ? `${project.settings.voltage} V` : "—"}</b></div><div><span>Corriente</span><b>{result ? `${result.totalCurrent.toFixed(3)} A` : "—"}</b></div><div><span>Potencia</span><b>{result ? `${result.totalPower.toFixed(1)} W` : "—"}</b></div><button onClick={resetBreakers}>Restablecer protecciones</button></div>
      </aside>
      {rightCollapsed && <button className="panel-reveal reveal-right" aria-label="Mostrar panel técnico" onClick={() => setRightCollapsed(false)}>‹</button>}
    </section>

    <section className={`event-dock ${events.length ? "dock-active" : "dock-clear"}`}><div className="dock-heading"><div><b>Diagnóstico en tiempo real</b><span>{events.length ? `${events.length} eventos` : "Sin alertas activas"}</span></div>{events.length > 1 && <button className="clear-events" onClick={() => setEvents([])}>Limpiar todo</button>}</div>{events.length ? events.slice(0, 4).map((event, index) => <div className={`dock-event severity-${event.severity}`} key={`${event.timestamp}-${index}`}><span>{event.severity === "critical" || event.severity === "error" ? "!" : "i"}</span><div><b>{event.title}</b><small>{event.explanation}</small></div><button className="dismiss-event" aria-label={`Cerrar aviso: ${event.title}`} title="Cerrar aviso" onClick={() => dismissEvent(index)}>×</button></div>) : <div className="dock-empty"><span>✓</span> Sistema listo. Los avisos aparecerán aquí y podrán cerrarse individualmente.</div>}</section>

    {contextMenu && <div className="workbench-context-menu" style={{ left: contextMenu.x, top: contextMenu.y }}>
      <div className="context-heading"><small>{contextMenu.kind === "component" ? "EQUIPO SELECCIONADO" : "CONDUCTOR SELECCIONADO"}</small><b>{contextMenu.kind === "component" ? (selected ? COMPONENT_REGISTRY[selected.type].displayName : "Componente") : (selectedWire?.label ?? "Cable")}</b></div>
      {contextMenu.kind === "component" && <><button onClick={() => { duplicateSelected(); setContextMenu(null); }}>⧉ Duplicar</button><div className="context-size"><span>Tamaño directo</span><button onClick={() => patchComponentScale(contextMenu.id, -0.1)}>−</button><b>{Math.round((selected?.scale ?? 1) * 100)}%</b><button onClick={() => patchComponentScale(contextMenu.id, 0.1)}>+</button></div><div className="context-align"><button onClick={() => alignSelected("y")}>═ Misma fila</button><button onClick={() => alignSelected("x")}>║ Misma columna</button></div></>}
      {contextMenu.kind === "component" && selected && OUTLET_TYPES.includes(selected.type) && <div className="appliance-menu"><span>CONECTAR CARGA VIRTUAL</span>{APPLIANCE_LOADS.filter((appliance) => (["outlet-220", "outlet-240-industrial", "outlet-3p"].includes(selected.type) ? appliance.voltage === 220 : appliance.voltage === 120)).map((appliance) => <button key={appliance.id} onClick={() => connectAppliance(selected.id, appliance)}><b>{appliance.icon}</b><span>{appliance.name}<small>{appliance.watts} W · {appliance.voltage} V</small></span></button>)}{selected.properties.applianceName && <button className="disconnect-appliance" onClick={() => connectAppliance(selected.id, null)}>× Desconectar carga</button>}</div>}
      <button onClick={() => { setRightCollapsed(false); setContextMenu(null); }}>⚙ Ver propiedades</button>
      <button className="context-delete" onClick={() => deleteItem(contextMenu.kind, contextMenu.id)}>× Eliminar {contextMenu.kind === "component" ? "equipo" : "cable"}</button>
    </div>}

    {showProjects && <div className="projects-backdrop" role="dialog" aria-modal="true" aria-label="Mis proyectos"><section className="projects-library"><button className="projects-close" onClick={() => setShowProjects(false)}>×</button><div className="projects-title"><div><small>ARCHIVO LOCAL</small><h1>Mis proyectos</h1><p>Cada cambio se guarda automáticamente. Abre un trabajo anterior o descarga su plano.</p></div><button onClick={saveCurrentProject}>Guardar proyecto actual</button></div>{savedProjects.length ? <div className="project-list">{savedProjects.map((saved) => <article key={saved.id} className={saved.id === project.id ? "current" : ""}><div className="project-preview"><span>⚡</span><b>{saved.components.length}</b><small>equipos</small></div><div className="project-info"><small>{saved.id === project.id ? "PROYECTO ACTUAL" : saved.projectType.toUpperCase()}</small><h2>{saved.name}</h2><p>{saved.conductors.length} cables · {saved.settings.voltage} V · Actualizado {new Date(saved.updatedAt).toLocaleString("es-CO")}</p><div><button className="open-project" onClick={() => restoreProject(saved)}>Abrir</button><button onClick={() => void exportPdf(saved)}>PDF</button><button onClick={() => exportSvg(saved)}>SVG</button><button onClick={() => exportJson(saved)}>JSON</button><button className="delete-project" onClick={() => removeSavedProject(saved.id)}>Eliminar</button></div></div></article>)}</div> : <div className="projects-empty"><span>▤</span><h2>Todavía no hay proyectos guardados</h2><p>Guarda el diseño actual para crear el primero.</p></div>}</section></div>}

    {showGuide && <div className="guide-backdrop" role="dialog" aria-modal="true" aria-label="Cómo usar ElectroLab"><div className="guide-card"><button className="guide-close" onClick={() => setShowGuide(false)}>×</button><span className="guide-kicker">BANCO AMPLIADO</span><h1>Cablea arrastrando como en un banco real</h1><p>Abre “Tablero de breakers” para estudiar un alimentador, seis circuitos, neutro y tierra.</p><div className="guide-steps"><div><span>1</span><img src={componentImage("breaker-panel")} alt="" /><b>Arma el tablero</b><small>Conecta acometida L/N/PE y usa las salidas C1–C6.</small></div><div><span>2</span><div className="guide-cable"><i /><i /></div><b>Arrastra el cable</b><small>Presiona un borne, mantén, lleva el mouse y suelta.</small></div><div><span>3</span><img src={componentImage("lamp")} alt="" /><b>Ajusta y prueba</b><small>Reduce equipos desde Tamaño y después energiza.</small></div></div><div className="guide-legend"><i className="red" />Fase L<i className="blue" />Neutro N<i className="green" />Tierra PE<i className="orange" />Retorno R</div><button className="guide-start" onClick={() => { setShowGuide(false); setMode("wire"); }}>ENTENDIDO · EMPEZAR A CABLEAR</button></div></div>}
  </main>;
}
