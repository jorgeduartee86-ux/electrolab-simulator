# ElectroLab Simulator — Plan de implementación

## Estado

- [x] Fase 0 — Base, arquitectura, modelos, unidades, calidad y documentación inicial.
- [x] Fase 1 — Editor eléctrico mínimo funcional y simulación resistiva educativa.
- [x] Revisión UX 0.2 — Banco realista, cableado guiado por bornes y controles físicos.
- [x] Revisión UX 0.3 — Cableado por arrastre, escala y tablero residencial modular.
- [ ] Fase 2 — Análisis nodal general, circuitos serie/paralelo arbitrarios y Web Worker.
- [ ] Fase 3 — Curvas de protección, fallas configurables y coordinación básica.
- [ ] Fase 4 — Plano arquitectónico residencial y capas.
- [ ] Fase 5 — Impedancia AC, trifásico, motores y caída de tensión.
- [ ] Fase 6 — Control industrial.
- [ ] Fase 7 — Instrumentos y reportes PDF.
- [ ] Fase 8 — Ejercicios educativos.
- [ ] Fase 9 — PWA, accesibilidad avanzada y pruebas de estrés.

## Primera entrega

Editor de escritorio con biblioteca de componentes, lienzo, terminales, conductores por arrastre, propiedades, duplicado/eliminación, historial, autosave, demostración funcional, simulación de cargas resistivas, encendido de lámparas, detección de circuito abierto y corto, breaker simplificado y registro de eventos.

## Clasificación de cálculos

- Exactos dentro del modelo: Ley de Ohm, potencia resistiva y suma de corrientes de cargas en paralelo alimentadas a tensión ideal.
- Basados en parámetros: tensión de fuente, potencia/resistencia de carga y corriente nominal del breaker.
- Simplificados: disparo instantáneo por corto y disparo inmediato por sobrecarga superior al 125 %.
- Pendientes de validación profesional: selección real de conductores/protecciones, coordinación, capacidad interruptiva y cualquier instalación física.

## Riesgos y mitigaciones

- Grafos inválidos: terminales tipados, validación y mensajes comprensibles.
- Resultados engañosos: etiqueta permanente de modelo educativo y límites documentados.
- Pérdida de trabajo: esquema versionado, autosave y validación al recuperar.
- Estados inconsistentes: simulación pura separada de React y proyecto serializable.
