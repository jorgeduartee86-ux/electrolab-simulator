# Arquitectura

La interfaz React gestiona interacción y presentación. El registro tipado crea componentes sin acoplarlos al lienzo. El proyecto es un grafo serializable de componentes, terminales y conductores. `src/electrical-engine` recibe ese grafo y devuelve resultados y hallazgos sin depender de React. La persistencia usa un adaptador local versionado; podrá sustituirse por IndexedDB o sincronización remota.

Flujo: editor → proyecto tipado → motor puro → resultados/eventos → estados visuales.

