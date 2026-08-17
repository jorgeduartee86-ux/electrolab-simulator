import type { ElectricalProject } from "../../types/electrical";

export function createThreePhaseProject(): ElectricalProject {
  return {
    schemaVersion: "1.0.0",
    id: crypto.randomUUID(),
    name: "Banco trifásico 220 V",
    projectType: "industrial",
    settings: { voltage: 220, frequency: 60 },
    updatedAt: new Date().toISOString(),
    components: [
      { id: "source-3p", type: "three-phase-source", x: 35, y: 120, rotation: 0, scale: 0.9, properties: { phaseVoltage: 127, lineVoltage: 220, frequency: 60, label: "Red 3Φ 220/127 V" } },
      { id: "breaker-3p", type: "breaker-3p", x: 250, y: 105, rotation: 0, scale: 0.9, properties: { closed: true, tripped: false, rating: 40, label: "Breaker 3P 40 A" } },
      { id: "pump-3p", type: "pump-3p", x: 545, y: 75, rotation: 0, scale: 1, properties: { watts: 3000, powerFactor: 0.85, label: "Bomba trifásica 3F+N" } },
      { id: "outlet-220", type: "outlet-220", x: 555, y: 325, rotation: 0, scale: 0.9, properties: { watts: 0, label: "Toma 220 V" } },
      { id: "meter-3p", type: "multimeter", x: 790, y: 280, rotation: 0, scale: 0.95, properties: { mode: "AC V", label: "Multímetro" } },
    ],
    conductors: [
      { id: "l1-in", from: { componentId: "source-3p", terminalId: "L1" }, to: { componentId: "breaker-3p", terminalId: "L1_IN" }, color: "#e53935", gaugeAwg: 10, material: "copper", label: "Fase L1", function: "line" },
      { id: "l2-in", from: { componentId: "source-3p", terminalId: "L2" }, to: { componentId: "breaker-3p", terminalId: "L2_IN" }, color: "#1f2937", gaugeAwg: 10, material: "copper", label: "Fase L2", function: "line" },
      { id: "l3-in", from: { componentId: "source-3p", terminalId: "L3" }, to: { componentId: "breaker-3p", terminalId: "L3_IN" }, color: "#8b5a2b", gaugeAwg: 10, material: "copper", label: "Fase L3", function: "line" },
      { id: "l1-pump", from: { componentId: "breaker-3p", terminalId: "L1_OUT" }, to: { componentId: "pump-3p", terminalId: "L1" }, color: "#e53935", gaugeAwg: 10, material: "copper", label: "L1 bomba", function: "line" },
      { id: "l2-pump", from: { componentId: "breaker-3p", terminalId: "L2_OUT" }, to: { componentId: "pump-3p", terminalId: "L2" }, color: "#1f2937", gaugeAwg: 10, material: "copper", label: "L2 bomba", function: "line" },
      { id: "l3-pump", from: { componentId: "breaker-3p", terminalId: "L3_OUT" }, to: { componentId: "pump-3p", terminalId: "L3" }, color: "#8b5a2b", gaugeAwg: 10, material: "copper", label: "L3 bomba", function: "line" },
      { id: "n-pump", from: { componentId: "source-3p", terminalId: "N" }, to: { componentId: "pump-3p", terminalId: "N" }, color: "#1877f2", gaugeAwg: 10, material: "copper", label: "Neutro N bomba", function: "neutral" },
      { id: "l1-outlet", from: { componentId: "breaker-3p", terminalId: "L1_OUT" }, to: { componentId: "outlet-220", terminalId: "L1" }, color: "#e53935", gaugeAwg: 12, material: "copper", label: "L1 toma 220", function: "line" },
      { id: "l2-outlet", from: { componentId: "breaker-3p", terminalId: "L2_OUT" }, to: { componentId: "outlet-220", terminalId: "L2" }, color: "#1f2937", gaugeAwg: 12, material: "copper", label: "L2 toma 220", function: "line" },
      { id: "pe-pump", from: { componentId: "source-3p", terminalId: "PE" }, to: { componentId: "pump-3p", terminalId: "PE" }, color: "#94c11f", gaugeAwg: 10, material: "copper", label: "PE bomba", function: "ground" },
      { id: "pe-outlet", from: { componentId: "source-3p", terminalId: "PE" }, to: { componentId: "outlet-220", terminalId: "PE" }, color: "#94c11f", gaugeAwg: 12, material: "copper", label: "PE toma", function: "ground" },
    ],
  };
}
