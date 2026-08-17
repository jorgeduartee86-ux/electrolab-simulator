# ElectroLab Simulator

Aplicación web para crear y simular circuitos eléctricos conceptuales. La primera entrega incluye editor de componentes, cableado interactivo, propiedades, historial, autosave, simulación resistiva, lámparas, detección de circuito abierto y corto, breaker simplificado, resultados y eventos.

## Uso local

Requiere Node.js 22 o posterior.

```bash
npm install
npm run dev
```

Para verificar:

```bash
npm test
npm run build
```

La aplicación abre automáticamente un proyecto de demostración. Arrastra componentes desde la biblioteca, conecta terminales arrastrando entre los puntos visibles, usa doble clic para accionar interruptores y breakers, y pulsa **Simular**.

## Extensión

Para añadir un componente, incorpora una definición tipada en `src/features/components-library/registry.ts` y, si afecta la electricidad, su modelo en `src/electrical-engine`. Las fórmulas deben añadirse al motor, nunca a los componentes React. El proyecto guardado usa el esquema descrito en `PROJECT_SCHEMA.md`.

## Qué no hace todavía

No realiza análisis normativo, selección certificada de conductores, cálculo real de cortocircuito, arco eléctrico, coordinación de protecciones, impedancias AC generales ni planos arquitectónicos. Es una herramienta educativa y conceptual; no sustituye a un ingeniero electricista autorizado.

