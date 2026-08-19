import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { measureVoltage, simulateProject } from "../src/electrical-engine/simulation";
import { createDemoProject } from "../src/features/projects/demoProject";
import { createPanelProject } from "../src/features/projects/panelProject";
import { createThreePhaseProject } from "../src/features/projects/threePhaseProject";
import { isElectricalProject } from "../src/persistence/projectStorage";

describe("motor eléctrico resistivo", () => {
  it("resuelve una lámpara de 60 W a 120 V", () => {
    const project = createDemoProject();
    const result = simulateProject(project);
    assert.equal(result.status, "healthy");
    assert.ok(Math.abs(result.totalCurrent - 0.5) < 0.000001);
    assert.ok(Math.abs(result.totalPower - 60) < 0.000001);
    assert.equal(result.componentResults.lamp.energized, true);
  });

  it("detecta un circuito abierto", () => {
    const project = createDemoProject();
    project.components = project.components.map((component) => component.id === "switch" ? { ...component, properties: { ...component.properties, closed: false } } : component);
    const result = simulateProject(project);
    assert.equal(result.status, "open");
    assert.equal(result.findings.some((finding) => finding.code === "OPEN_CIRCUIT"), true);
  });

  it("detecta un corto fase-neutro y solicita disparo", () => {
    const project = createDemoProject();
    project.conductors.push({ id: "short", from: { componentId: "source", terminalId: "L" }, to: { componentId: "source", terminalId: "N" }, color: "#ef4444", gaugeAwg: 12, material: "copper", label: "Falla controlada" });
    const result = simulateProject(project);
    assert.equal(result.shortCircuit, true);
    assert.equal(result.status, "fault");
    assert.ok(result.shouldTripBreakerIds.includes("breaker"));
  });

  it("solicita disparo por sobrecarga simplificada", () => {
    const project = createDemoProject();
    project.components.push({ id: "heavy", type: "resistor", x: 0, y: 0, rotation: 0, properties: { resistance: 1, label: "Carga intensa" } });
    project.conductors.push(
      { id: "ha", from: { componentId: "heavy", terminalId: "A" }, to: { componentId: "breaker", terminalId: "OUT" }, color: "#111827", gaugeAwg: 12, material: "copper", label: "Fase" },
      { id: "hb", from: { componentId: "heavy", terminalId: "B" }, to: { componentId: "neutral", terminalId: "N" }, color: "#f8fafc", gaugeAwg: 12, material: "copper", label: "Neutro" },
    );
    assert.ok(simulateProject(project).shouldTripBreakerIds.includes("breaker"));
  });

  it("alimenta una lámpara desde el tablero y su barra de neutro", () => {
    const result = simulateProject(createPanelProject());
    assert.equal(result.status, "healthy");
    assert.equal(result.componentResults["panel-lamp"].energized, true);
    assert.ok(Math.abs(result.totalCurrent - 0.5) < 0.000001);
  });

  it("alimenta una bomba trifásica cuando recibe L1, L2, L3 y neutro", () => {
    const result = simulateProject(createThreePhaseProject());
    assert.equal(result.status, "healthy");
    assert.equal(result.componentResults["pump-3p"].energized, true);
    assert.equal(result.componentResults["pump-3p"].voltage, 220);
    assert.ok(result.componentResults["pump-3p"].current > 9);
  });

  it("mantiene apagada la bomba trifásica si falta el neutro", () => {
    const project = createThreePhaseProject();
    project.conductors = project.conductors.filter((wire) => wire.id !== "n-pump");
    assert.equal(simulateProject(project).componentResults["pump-3p"].energized, false);
  });

  it("energiza la toma de 220 V y permite comprobarla con el multímetro", () => {
    const project = createThreePhaseProject();
    const result = simulateProject(project);
    assert.equal(result.componentResults["outlet-220"].energized, true);
    const voltage = measureVoltage(project, { componentId: "outlet-220", terminalId: "L1" }, { componentId: "outlet-220", terminalId: "L2" });
    assert.ok(voltage !== null && Math.abs(voltage - 220) < 0.1);
  });

  it("enciende pilotos industriales conectados entre fase y neutro", () => {
    const project = createDemoProject();
    project.components.push({ id: "pilot", type: "pilot-green", x: 0, y: 0, rotation: 0, properties: { watts: 2, label: "Marcha" } });
    project.conductors.push(
      { id: "pilot-l", from: { componentId: "pilot", terminalId: "L" }, to: { componentId: "breaker", terminalId: "OUT" }, color: "#e53935", gaugeAwg: 14, material: "copper", label: "Fase" },
      { id: "pilot-n", from: { componentId: "pilot", terminalId: "N" }, to: { componentId: "neutral", terminalId: "N" }, color: "#1877f2", gaugeAwg: 14, material: "copper", label: "Neutro" },
    );
    const result = simulateProject(project);
    assert.equal(result.componentResults.pilot.energized, true);
    assert.equal(result.componentResults.pilot.power, 2);
  });
});

describe("esquema de proyecto", () => {
  it("acepta el esquema vigente y rechaza datos incompletos", () => {
    assert.equal(isElectricalProject(createDemoProject()), true);
    assert.equal(isElectricalProject({ schemaVersion: "1.0.0" }), false);
  });
});
