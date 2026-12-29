---
name: lunarc-architecture
description: Organizar módulos de Roblox en Luau o TypeScript con Rojo. Usar al crear servicios, compartir código entre mapas, tipar contratos o resolver dependencias circulares.
---

# Ubicar un cambio en el árbol de Roblox

1. Consulta `lunarc context` y el manifiesto. Para una fuente concreta usa `lunarc why RUTA`. Identifica los mapas y servicios que la reciben antes de trasladarla. Para un proyecto TypeScript ya compilado puedes usar `--no-compile` con `why`.
2. Sigue una acción completa. El cliente presenta la interfaz y envía intención, el servidor cambia el estado y los módulos compartidos contienen tipos o reglas puras públicas. No pongas claves, lógica privada ni decisiones de autoridad en ReplicatedStorage.
3. Conserva la arquitectura del juego. Define una interfaz pequeña y explícita usando tipos Luau o TypeScript. Separa creación, inicio y limpieza de conexiones. Evita iniciar bucles o conectar eventos durante `require` y rompe ciclos extrayendo contratos o inyectando dependencias.
4. Protege el comportamiento anterior con una prueba de la función pura. Comprueba dos inicializaciones y la destrucción de la sesión. Verifica cada mapa afectado con `lunarc check` y, en un proyecto de confianza, `lunarc verify`.

Entrega un mapa breve de dependencias y los archivos fuente modificados. Conserva los archivos generados a cargo del compilador y revisa que el cliente nunca recibe los módulos privados.
