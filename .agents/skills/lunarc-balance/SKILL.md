---
name: lunarc-balance
description: Ajustar la economía, dificultad, progresión y recompensas de un juego de Roblox. Usar para simular partidas con semillas, detectar bloqueos o comparar curvas.
---

# Medir el progreso de una partida

1. Define la unidad de progreso y un objetivo observable, por ejemplo las rondas necesarias para conseguir el primer puente. Anota el saldo inicial, cada fuente y gasto, las probabilidades y los límites. Separa datos observados de hipótesis.
2. Construye una función pura de transición con estado, acción y fuente de azar inyectada. Prueba saldo exacto, un punto menos, tope, acción repetida y abandono. Ni una acción inválida ni un reintento deben alterar el inventario.
3. Simula perfiles distintos con las mismas semillas para cada variante. En una prueba de Lune usa `tonumber(require("@lune/process").env.LUNARC_SEED) or 1` al inicializar el generador. Ejecuta en un proyecto de confianza `lunarc test --filter balance --seed 71 --repeat 30` si ya existe esa prueba.
4. Calcula mediana, percentil 90 y fracción que no llega al objetivo en el plazo elegido. Indica cuántos intentos quedaron fuera. Si la muestra es pequeña, conserva las semillas extremas y evita atribuir precisión a la cola.

Entrega una comparación que cambie un solo parámetro. Justifica el coste para jugadores nuevos y avanzados. Repite el peor caso con la semilla concreta y contrástalo con una partida real antes de aplicar la curva.
