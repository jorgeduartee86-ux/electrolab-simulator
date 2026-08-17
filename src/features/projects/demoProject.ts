import type { ElectricalProject } from "../../types/electrical";

export function createDemoProject(): ElectricalProject {
  return {
    schemaVersion: "1.0.0",
    id: crypto.randomUUID(),
    name: "Lámpara con interruptor",
    projectType: "residential",
    settings: { voltage: 120, frequency: 60 },
    updatedAt: new Date().toISOString(),
    components: [
      { id: "source", type: "ac-source", x: 70, y: 155, rotation: 0, properties: { voltage: 120, frequency: 60, label: "Red 120 V" } },
      { id: "breaker", type: "breaker", x: 245, y: 105, rotation: 0, properties: { closed: true, tripped: false, rating: 15, label: "Breaker 15 A" } },
      { id: "switch", type: "switch", x: 420, y: 105, rotation: 0, properties: { closed: true, label: "Interruptor" } },
      { id: "lamp", type: "lamp", x: 600, y: 105, rotation: 0, properties: { watts: 60, label: "Lámpara 60 W" } },
      { id: "neutral", type: "neutral", x: 420, y: 300, rotation: 0, properties: { label: "Barra neutro" } },
      { id: "ground", type: "ground", x: 600, y: 300, rotation: 0, properties: { label: "Tierra PE" } },
    ],
    conductors: [
      { id: "w1", from: { componentId: "source", terminalId: "L" }, to: { componentId: "breaker", terminalId: "IN" }, color: "#e53935", gaugeAwg: 12, material: "copper", label: "Fase L", function: "line" },
      { id: "w2", from: { componentId: "breaker", terminalId: "OUT" }, to: { componentId: "switch", terminalId: "IN" }, color: "#e53935", gaugeAwg: 12, material: "copper", label: "Fase protegida", function: "line" },
      { id: "w3", from: { componentId: "switch", terminalId: "OUT" }, to: { componentId: "lamp", terminalId: "L" }, color: "#f59e0b", gaugeAwg: 12, material: "copper", label: "Retorno", function: "return" },
      { id: "w4", from: { componentId: "lamp", terminalId: "N" }, to: { componentId: "neutral", terminalId: "N" }, color: "#1877f2", gaugeAwg: 12, material: "copper", label: "Neutro N", function: "neutral" },
      { id: "w5", from: { componentId: "neutral", terminalId: "N" }, to: { componentId: "source", terminalId: "N" }, color: "#1877f2", gaugeAwg: 12, material: "copper", label: "Neutro de fuente", function: "neutral" },
    ],
  };
}
