import { COMPONENT_REGISTRY } from "../features/components-library/registry";
import type { ElectricalComponent, ElectricalProject, SimulationFinding, SimulationResult } from "../types/electrical";

export interface CircuitEndpoint { componentId: string; terminalId: string }

class DisjointSet {
  private parent = new Map<string, string>();
  add(value: string) { if (!this.parent.has(value)) this.parent.set(value, value); }
  find(value: string): string { this.add(value); const parent = this.parent.get(value)!; if (parent === value) return value; const root = this.find(parent); this.parent.set(value, root); return root; }
  union(a: string, b: string) { const rootA = this.find(a); const rootB = this.find(b); if (rootA !== rootB) this.parent.set(rootA, rootB); }
}

const terminalKey = (componentId: string, terminalId: string) => `${componentId}:${terminalId}`;
const numberProperty = (component: ElectricalComponent, key: string, fallback: number) => {
  const value = component.properties[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
};

function buildNetwork(project: ElectricalProject) {
  const dsu = new DisjointSet();
  for (const component of project.components) for (const terminal of COMPONENT_REGISTRY[component.type].terminals) dsu.add(terminalKey(component.id, terminal.id));
  for (const conductor of project.conductors) dsu.union(terminalKey(conductor.from.componentId, conductor.from.terminalId), terminalKey(conductor.to.componentId, conductor.to.terminalId));
  for (const component of project.components) {
    const available = component.properties.closed === true && component.properties.tripped !== true && component.properties.blown !== true;
    if (["switch", "selector", "dimmer", "pushbutton-no", "pushbutton-green", "emergency-stop", "limit-switch", "float-switch", "breaker", "fuse", "overload-relay", "motor-protector", "mccb"].includes(component.type) && available) dsu.union(terminalKey(component.id, "IN"), terminalKey(component.id, "OUT"));
    if (component.type === "switch-double") {
      if (component.properties.closed === true) dsu.union(terminalKey(component.id, "IN"), terminalKey(component.id, "OUT1"));
      if (component.properties.channel2 === true) dsu.union(terminalKey(component.id, "IN"), terminalKey(component.id, "OUT2"));
    }
    if (component.type === "switch-2p" && available) { dsu.union(terminalKey(component.id, "L_IN"), terminalKey(component.id, "L_OUT")); dsu.union(terminalKey(component.id, "N_IN"), terminalKey(component.id, "N_OUT")); }
    if (component.type === "motion-switch" && component.properties.closed === true) dsu.union(terminalKey(component.id, "L"), terminalKey(component.id, "OUT"));
    if (component.type === "switch-3way") dsu.union(terminalKey(component.id, "COM"), terminalKey(component.id, component.properties.position === 2 ? "T2" : "T1"));
    if (component.type === "switch-4way") {
      const crossed = component.properties.position === 2;
      dsu.union(terminalKey(component.id, "A1"), terminalKey(component.id, crossed ? "B2" : "B1"));
      dsu.union(terminalKey(component.id, "A2"), terminalKey(component.id, crossed ? "B1" : "B2"));
    }
    if (component.type === "switch-double-3way") {
      const suffix = component.properties.position === 2 ? "B" : "A";
      dsu.union(terminalKey(component.id, "COM1"), terminalKey(component.id, `T1${suffix}`));
      dsu.union(terminalKey(component.id, "COM2"), terminalKey(component.id, `T2${suffix}`));
    }
    if (component.type === "breaker-2p" && available) { dsu.union(terminalKey(component.id, "L1_IN"), terminalKey(component.id, "L1_OUT")); dsu.union(terminalKey(component.id, "L2_IN"), terminalKey(component.id, "L2_OUT")); }
    if (component.type === "breaker-3p" && available) for (const phase of ["L1", "L2", "L3"]) dsu.union(terminalKey(component.id, `${phase}_IN`), terminalKey(component.id, `${phase}_OUT`));
    if (component.type === "rcd" && available) { dsu.union(terminalKey(component.id, "L_IN"), terminalKey(component.id, "L_OUT")); dsu.union(terminalKey(component.id, "N_IN"), terminalKey(component.id, "N_OUT")); }
    if (component.type === "breaker-panel") {
      if (available) for (const circuit of ["C1", "C2", "C3", "C4", "C5", "C6"]) dsu.union(terminalKey(component.id, "MAIN_L"), terminalKey(component.id, circuit));
      dsu.union(terminalKey(component.id, "MAIN_N"), terminalKey(component.id, "N_BAR"));
      dsu.union(terminalKey(component.id, "MAIN_PE"), terminalKey(component.id, "PE_BAR"));
    }
    if (component.type === "contactor" && component.properties.closed === true) dsu.union(terminalKey(component.id, "L1"), terminalKey(component.id, "T1"));
    if (component.type === "relay" && component.properties.closed === true) dsu.union(terminalKey(component.id, "COM"), terminalKey(component.id, "NO"));
    if (["aux-contactor", "intermediate-relay", "timer-on"].includes(component.type) && component.properties.closed === true) dsu.union(terminalKey(component.id, "COM"), terminalKey(component.id, "NO"));
    if (component.type === "proximity-sensor" && component.properties.closed === true) dsu.union(terminalKey(component.id, "L"), terminalKey(component.id, "OUT"));
    if (component.type === "energy-meter-1p" && available) { dsu.union(terminalKey(component.id, "L_IN"), terminalKey(component.id, "L_OUT")); dsu.union(terminalKey(component.id, "N_IN"), terminalKey(component.id, "N_OUT")); }
    if (component.type === "ammeter") dsu.union(terminalKey(component.id, "IN"), terminalKey(component.id, "OUT"));
    if (component.type === "current-transformer") dsu.union(terminalKey(component.id, "P1"), terminalKey(component.id, "P2"));
    if (component.type === "terminal-block") for (const index of ["1", "2", "3"]) dsu.union(terminalKey(component.id, `A${index}`), terminalKey(component.id, `B${index}`));
  }
  return dsu;
}

function sourcePotentials(project: ElectricalProject, dsu: DisjointSet) {
  const source = project.components.find((component) => component.type === "three-phase-source" || component.type === "ac-source");
  if (!source) return null;
  const potentials = new Map<string, { re: number; im: number }>();
  if (source.type === "ac-source") {
    const voltage = numberProperty(source, "voltage", project.settings.voltage);
    potentials.set(dsu.find(terminalKey(source.id, "L")), { re: voltage, im: 0 });
    potentials.set(dsu.find(terminalKey(source.id, "N")), { re: 0, im: 0 });
    return { source, potentials, phaseRoots: [dsu.find(terminalKey(source.id, "L"))], neutralRoot: dsu.find(terminalKey(source.id, "N")), groundRoot: null, phaseVoltage: voltage, lineVoltage: voltage };
  }
  const phaseVoltage = numberProperty(source, "phaseVoltage", 127);
  const lineVoltage = numberProperty(source, "lineVoltage", Math.sqrt(3) * phaseVoltage);
  const phaseRoots = ["L1", "L2", "L3"].map((id) => dsu.find(terminalKey(source.id, id)));
  const phasors = [0, -120, 120].map((degrees) => ({ re: phaseVoltage * Math.cos(degrees * Math.PI / 180), im: phaseVoltage * Math.sin(degrees * Math.PI / 180) }));
  phaseRoots.forEach((root, index) => potentials.set(root, phasors[index]));
  const neutralRoot = dsu.find(terminalKey(source.id, "N"));
  const groundRoot = dsu.find(terminalKey(source.id, "PE"));
  potentials.set(neutralRoot, { re: 0, im: 0 }); potentials.set(groundRoot, { re: 0, im: 0 });
  return { source, potentials, phaseRoots, neutralRoot, groundRoot, phaseVoltage, lineVoltage };
}

export function measureVoltage(project: ElectricalProject, first: CircuitEndpoint | null, second: CircuitEndpoint | null): number | null {
  if (!first || !second) return null;
  const dsu = buildNetwork(project); const sourceData = sourcePotentials(project, dsu);
  if (!sourceData) return null;
  const a = sourceData.potentials.get(dsu.find(terminalKey(first.componentId, first.terminalId)));
  const b = sourceData.potentials.get(dsu.find(terminalKey(second.componentId, second.terminalId)));
  if (!a || !b) return null;
  return Math.hypot(a.re - b.re, a.im - b.im);
}

export function simulateProject(project: ElectricalProject): SimulationResult {
  const now = new Date().toISOString(); const findings: SimulationFinding[] = [];
  const dsu = buildNetwork(project); const sourceData = sourcePotentials(project, dsu);
  const empty: SimulationResult = { status: "no-source", totalCurrent: 0, totalPower: 0, shortCircuit: false, shouldTripBreakerIds: [], componentResults: {}, findings };
  if (!sourceData) { findings.push({ code: "SOURCE_DISCONNECTED", title: "No hay una fuente", explanation: "Añade una fuente AC monofásica o trifásica.", severity: "error", timestamp: now }); return empty; }

  const allReferenceRoots = [...sourceData.phaseRoots, sourceData.neutralRoot, ...(sourceData.groundRoot ? [sourceData.groundRoot] : [])];
  const shortCircuit = new Set(allReferenceRoots).size !== allReferenceRoots.length;
  let totalCurrent = 0; let totalPower = 0; const componentResults: SimulationResult["componentResults"] = {};
  const singlePhaseLoads = project.components.filter((component) => ["lamp", "lamp-led", "ceiling-light", "downlight", "floodlight", "led-strip", "emergency-light", "resistor", "motor-1p", "pump", "outlet", "outlet-duplex", "outlet-gfci", "outlet-usb", "pilot-red", "pilot-green", "fluorescent", "buzzer", "motor-dc"].includes(component.type));
  const threePhaseLoads = project.components.filter((component) => ["motor-3p", "pump-3p", "outlet-3p"].includes(component.type));
  const lineLoads = project.components.filter((component) => ["outlet-220", "outlet-240-industrial"].includes(component.type));

  for (const load of singlePhaseLoads) {
    const terminals = COMPONENT_REGISTRY[load.type].terminals; const first = terminals.find((terminal) => terminal.role === "load" || terminal.role === "line") ?? terminals[0]; const second = terminals.find((terminal) => terminal.role === "neutral") ?? terminals[1];
    const firstRoot = dsu.find(terminalKey(load.id, first.id)); const secondRoot = dsu.find(terminalKey(load.id, second.id));
    const energized = !shortCircuit && sourceData.phaseRoots.includes(firstRoot) && secondRoot === sourceData.neutralRoot;
    let current = 0; let power = 0;
    if (energized && load.type === "resistor") { const resistance = Math.max(0.001, numberProperty(load, "resistance", 120)); current = sourceData.phaseVoltage / resistance; power = sourceData.phaseVoltage * current; }
    else if (energized) { power = Math.max(0, numberProperty(load, "watts", load.type.startsWith("outlet") ? 0 : 60)); current = sourceData.phaseVoltage > 0 ? power / sourceData.phaseVoltage : 0; }
    totalCurrent += current; totalPower += power; componentResults[load.id] = { componentId: load.id, energized, voltage: energized ? sourceData.phaseVoltage : 0, current, power };
  }

  for (const load of threePhaseLoads) {
    const roots = ["L1", "L2", "L3"].map((terminalId) => dsu.find(terminalKey(load.id, terminalId)));
    const neutralReady = !["pump-3p", "outlet-3p"].includes(load.type) || dsu.find(terminalKey(load.id, "N")) === sourceData.neutralRoot;
    const energized = !shortCircuit && neutralReady && sourceData.phaseRoots.length === 3 && new Set(roots).size === 3 && roots.every((root) => sourceData.phaseRoots.includes(root));
    const defaultWatts = load.type === "outlet-3p" ? 0 : 2200; const power = energized ? Math.max(0, numberProperty(load, "watts", defaultWatts)) : 0; const pf = Math.max(0.1, numberProperty(load, "powerFactor", 0.85)); const current = energized ? power / (Math.sqrt(3) * sourceData.lineVoltage * pf) : 0;
    totalCurrent += current; totalPower += power; componentResults[load.id] = { componentId: load.id, energized, voltage: energized ? sourceData.lineVoltage : 0, current, power };
  }

  for (const load of lineLoads) {
    const firstRoot = dsu.find(terminalKey(load.id, "L1")); const secondRoot = dsu.find(terminalKey(load.id, "L2"));
    const energized = !shortCircuit && firstRoot !== secondRoot && sourceData.phaseRoots.includes(firstRoot) && sourceData.phaseRoots.includes(secondRoot);
    const power = energized ? Math.max(0, numberProperty(load, "watts", 0)) : 0; const current = energized && sourceData.lineVoltage > 0 ? power / sourceData.lineVoltage : 0;
    totalCurrent += current; totalPower += power; componentResults[load.id] = { componentId: load.id, energized, voltage: energized ? sourceData.lineVoltage : 0, current, power };
  }

  const voltageBetween = (componentId: string, first: string, second: string) => {
    const a = sourceData.potentials.get(dsu.find(terminalKey(componentId, first)));
    const b = sourceData.potentials.get(dsu.find(terminalKey(componentId, second)));
    return a && b ? Math.hypot(a.re - b.re, a.im - b.im) : 0;
  };
  for (const meter of project.components.filter((component) => component.type === "voltmeter")) {
    const voltage = voltageBetween(meter.id, "COM", "V");
    componentResults[meter.id] = { componentId: meter.id, energized: voltage > 0, voltage, current: 0, power: 0 };
  }
  for (const meter of project.components.filter((component) => component.type === "ammeter")) {
    const root = dsu.find(terminalKey(meter.id, "IN")); const energized = sourceData.potentials.has(root);
    componentResults[meter.id] = { componentId: meter.id, energized, voltage: 0, current: energized ? totalCurrent : 0, power: 0 };
  }
  for (const meter of project.components.filter((component) => component.type === "current-transformer")) {
    const root = dsu.find(terminalKey(meter.id, "P1")); const energized = sourceData.potentials.has(root);
    componentResults[meter.id] = { componentId: meter.id, energized, voltage: 0, current: energized ? totalCurrent : 0, power: 0 };
  }
  for (const meter of project.components.filter((component) => component.type === "energy-meter-1p")) {
    const voltage = voltageBetween(meter.id, "L_IN", "N_IN");
    componentResults[meter.id] = { componentId: meter.id, energized: voltage > 0, voltage, current: voltage > 0 ? totalCurrent : 0, power: voltage > 0 ? totalPower : 0 };
  }
  for (const meter of project.components.filter((component) => component.type === "energy-meter-3p")) {
    const phaseRoots = ["L1", "L2", "L3"].map((terminal) => dsu.find(terminalKey(meter.id, terminal)));
    const neutralReady = dsu.find(terminalKey(meter.id, "N")) === sourceData.neutralRoot;
    const energized = sourceData.phaseRoots.length === 3 && neutralReady && new Set(phaseRoots).size === 3 && phaseRoots.every((root) => sourceData.phaseRoots.includes(root));
    componentResults[meter.id] = { componentId: meter.id, energized, voltage: energized ? sourceData.lineVoltage : 0, current: energized ? totalCurrent : 0, power: energized ? totalPower : 0 };
  }

  const loads = [...singlePhaseLoads, ...threePhaseLoads, ...lineLoads];
  const shouldTripBreakerIds = project.components.filter((component) => ["breaker", "breaker-2p", "breaker-3p", "breaker-panel", "rcd", "overload-relay", "motor-protector", "mccb"].includes(component.type) && component.properties.closed === true && component.properties.tripped !== true && (shortCircuit || totalCurrent > numberProperty(component, "rating", 15) * 1.25)).map((component) => component.id);
  if (shortCircuit) findings.push({ code: "DIRECT_SHORT", title: "Cortocircuito directo", explanation: "Dos referencias de alimentación quedaron unidas sin carga limitadora.", severity: "critical", timestamp: now });
  else if (!loads.some((load) => componentResults[load.id]?.energized)) findings.push({ code: "OPEN_CIRCUIT", title: "Circuito abierto", explanation: "Ninguna carga tiene una alimentación completa y válida.", severity: "warning", timestamp: now });
  for (const breakerId of shouldTripBreakerIds) findings.push({ code: shortCircuit ? "BREAKER_SHORT_TRIP" : "OVERLOAD", title: shortCircuit ? "Protección disparada" : "Sobrecarga", explanation: "La protección abrió el circuito al superar el umbral configurado.", severity: "error", componentId: breakerId, timestamp: now });
  for (const component of project.components) for (const terminal of COMPONENT_REGISTRY[component.type].terminals) {
    const connected = project.conductors.some((wire) => (wire.from.componentId === component.id && wire.from.terminalId === terminal.id) || (wire.to.componentId === component.id && wire.to.terminalId === terminal.id));
    if (!connected && !["ground", "multimeter"].includes(component.type)) findings.push({ code: "UNCONNECTED_TERMINAL", title: "Terminal sin conectar", explanation: `${terminal.label} no tiene conductor.`, severity: "info", componentId: component.id, timestamp: now });
  }
  return { status: shortCircuit ? "fault" : loads.some((load) => componentResults[load.id]?.energized) ? "healthy" : "open", totalCurrent, totalPower, shortCircuit, shouldTripBreakerIds, componentResults, findings };
}
