import type { ElectricalProject } from "../../types/electrical";

export function createPanelProject(): ElectricalProject {
  return {
    schemaVersion: "1.0.0",
    id: crypto.randomUUID(),
    name: "Tablero residencial de 6 circuitos",
    projectType: "residential",
    settings: { voltage: 120, frequency: 60 },
    updatedAt: new Date().toISOString(),
    components: [
      { id: "panel-source", type: "ac-source", x: 40, y: 155, rotation: 0, scale: 0.85, properties: { voltage: 120, frequency: 60, label: "Acometida 120 V" } },
      { id: "main-panel", type: "breaker-panel", x: 255, y: 70, rotation: 0, scale: 1, properties: { closed: true, tripped: false, rating: 60, label: "Tablero principal" } },
      { id: "panel-switch", type: "switch", x: 610, y: 90, rotation: 0, scale: 0.78, properties: { closed: true, label: "Interruptor sala" } },
      { id: "panel-lamp", type: "lamp", x: 820, y: 78, rotation: 0, scale: 0.82, properties: { watts: 60, label: "Iluminación sala" } },
      { id: "panel-outlet", type: "outlet", x: 790, y: 330, rotation: 0, scale: 0.78, properties: { watts: 0, label: "Tomacorriente circuito 2" } },
      { id: "panel-ground", type: "ground", x: 375, y: 455, rotation: 0, scale: 0.65, properties: { label: "Electrodo PE" } },
    ],
    conductors: [
      { id: "pf1", from: { componentId: "panel-source", terminalId: "L" }, to: { componentId: "main-panel", terminalId: "MAIN_L" }, color: "#e53935", gaugeAwg: 6, material: "copper", label: "Alimentador fase L", function: "line" },
      { id: "pn1", from: { componentId: "panel-source", terminalId: "N" }, to: { componentId: "main-panel", terminalId: "MAIN_N" }, color: "#1877f2", gaugeAwg: 6, material: "copper", label: "Alimentador neutro N", function: "neutral" },
      { id: "pg1", from: { componentId: "panel-ground", terminalId: "G" }, to: { componentId: "main-panel", terminalId: "MAIN_PE" }, color: "#94c11f", gaugeAwg: 8, material: "copper", label: "Puesta a tierra PE", function: "ground" },
      { id: "pc1", from: { componentId: "main-panel", terminalId: "C1" }, to: { componentId: "panel-switch", terminalId: "IN" }, color: "#e53935", gaugeAwg: 12, material: "copper", label: "Circuito 1 iluminación", function: "line" },
      { id: "pr1", from: { componentId: "panel-switch", terminalId: "OUT" }, to: { componentId: "panel-lamp", terminalId: "L" }, color: "#f59e0b", gaugeAwg: 12, material: "copper", label: "Retorno iluminación", function: "return" },
      { id: "pn2", from: { componentId: "panel-lamp", terminalId: "N" }, to: { componentId: "main-panel", terminalId: "N_BAR" }, color: "#1877f2", gaugeAwg: 12, material: "copper", label: "Neutro iluminación", function: "neutral" },
      { id: "pc2", from: { componentId: "main-panel", terminalId: "C2" }, to: { componentId: "panel-outlet", terminalId: "L" }, color: "#e53935", gaugeAwg: 12, material: "copper", label: "Circuito 2 tomas", function: "line" },
      { id: "pn3", from: { componentId: "panel-outlet", terminalId: "N" }, to: { componentId: "main-panel", terminalId: "N_BAR" }, color: "#1877f2", gaugeAwg: 12, material: "copper", label: "Neutro tomas", function: "neutral" },
      { id: "pg2", from: { componentId: "panel-outlet", terminalId: "G" }, to: { componentId: "main-panel", terminalId: "PE_BAR" }, color: "#94c11f", gaugeAwg: 12, material: "copper", label: "Tierra tomas", function: "ground" },
    ],
  };
}
