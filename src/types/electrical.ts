export type ComponentType =
  | "ac-source"
  | "breaker"
  | "switch"
  | "lamp"
  | "resistor"
  | "outlet"
  | "neutral"
  | "ground"
  | "junction"
  | "breaker-panel"
  | "breaker-2p"
  | "breaker-3p"
  | "rcd"
  | "fuse"
  | "contactor"
  | "pushbutton-no"
  | "emergency-stop"
  | "relay"
  | "motor-1p"
  | "motor-3p"
  | "transformer"
  | "battery"
  | "multimeter"
  | "pump"
  | "terminal-block"
  | "three-phase-source"
  | "pump-3p"
  | "outlet-220"
  | "switch-3way"
  | "switch-4way"
  | "selector"
  | "aux-contactor"
  | "overload-relay"
  | "motor-protector"
  | "timer-on"
  | "intermediate-relay"
  | "mccb"
  | "pushbutton-green"
  | "limit-switch"
  | "float-switch"
  | "proximity-sensor"
  | "pilot-red"
  | "pilot-green"
  | "fluorescent"
  | "buzzer"
  | "motor-dc"
  | "energy-meter-1p"
  | "energy-meter-3p"
  | "voltmeter"
  | "ammeter"
  | "current-transformer"
  | "switching-supply"
  | "lamp-led"
  | "ceiling-light"
  | "downlight"
  | "floodlight"
  | "led-strip"
  | "emergency-light"
  | "switch-double"
  | "switch-2p"
  | "dimmer"
  | "motion-switch"
  | "switch-double-3way"
  | "outlet-duplex"
  | "outlet-gfci"
  | "outlet-usb"
  | "outlet-240-industrial"
  | "outlet-3p";

export type TerminalRole = "line" | "neutral" | "ground" | "input" | "output" | "load" | "node";

export interface TerminalDefinition {
  id: string;
  label: string;
  role: TerminalRole;
  side: "left" | "right" | "top" | "bottom";
}

export interface ComponentDefinition {
  type: ComponentType;
  version: 1;
  displayName: string;
  category: string;
  symbol: string;
  description: string;
  terminals: TerminalDefinition[];
  defaultProperties: Record<string, number | string | boolean>;
}

export interface ElectricalComponent {
  id: string;
  type: ComponentType;
  x: number;
  y: number;
  rotation: number;
  scale?: number;
  properties: Record<string, number | string | boolean>;
}

export interface ElectricalConductor {
  id: string;
  from: { componentId: string; terminalId: string };
  to: { componentId: string; terminalId: string };
  color: string;
  gaugeAwg: number;
  material: "copper" | "aluminum";
  label: string;
  function?: "line" | "neutral" | "ground" | "return";
}

export interface ElectricalProject {
  schemaVersion: "1.0.0";
  id: string;
  name: string;
  projectType: "residential" | "commercial" | "industrial" | "free";
  settings: { voltage: number; frequency: 50 | 60 };
  components: ElectricalComponent[];
  conductors: ElectricalConductor[];
  updatedAt: string;
}

export type FindingSeverity = "info" | "suggestion" | "warning" | "error" | "critical";

export interface SimulationFinding {
  code: string;
  title: string;
  explanation: string;
  severity: FindingSeverity;
  componentId?: string;
  conductorId?: string;
  timestamp: string;
}

export interface ComponentResult {
  componentId: string;
  energized: boolean;
  voltage: number;
  current: number;
  power: number;
}

export interface SimulationResult {
  status: "healthy" | "open" | "fault" | "no-source";
  totalCurrent: number;
  totalPower: number;
  shortCircuit: boolean;
  shouldTripBreakerIds: string[];
  componentResults: Record<string, ComponentResult>;
  findings: SimulationFinding[];
}
