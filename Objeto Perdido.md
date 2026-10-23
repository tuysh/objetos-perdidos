# **Cazadores de Objetos Perdidos**

## 1. Concepto Central

**Pitch en una frase:** Un juego de exploración y supervivencia donde excavas durante el día buscando objetos perdidos, y de noche te refugias para planear tu próxima búsqueda usando un mapa especial que revela pistas sobre la ubicación de los objetivos.

**Diferenciador clave:** La información estratégica (dirección de objetos brillantes) solo se revela de noche desde el refugio, creando tensión entre riesgo de exposición nocturna y recompensa de inteligencia para el día siguiente.

## 2. Loop Principal de Juego

```javascript
DIA → Excavar y encontrar objetos → Vender en tienda → Mejorar equipo
           ↓
NOCHE → Refugiarse → Ver mapa y marcar direcciones → Planificar ruta del día siguiente
           ↓
         Repetir hasta conseguir 8 objetos específicos → VICTORIA
```

**Duración estimada de sesión:** 20-40 minutos por ronda completa.




## 3. Ciclo Día/Noche

| Parámetro            | Configuración                                         |
| -------------------- | ----------------------------------------------------- |
| Duración del día     | \~5-7 minutos (visible, seguro)                       |
| Duración de la noche | \~2-3 minutos (oscuro, peligroso)                     |
| Transición           | Iluminación dinámica de Roblox (`Lighting.ClockTime`) |

**Comportamiento del jugador por fase:**

| Fase  | Acción principal                      | Restricción                                     |
| ----- | ------------------------------------- | ----------------------------------------------- |
| Día   | Excavar, explorar, vender, mejorar    | A ciegas (sin detector o con detector limitado) |
| Noche | Refugiarse, planear, marcar dirección | Fuera del refugio = peligro constante           |




## 4. Mecánica de Excavación

### Sistema de Spots Enterrados

- **Cantidad:** Puntos aleatorios distribuidos en el mapa cada día
- **Visibilidad:** Sin pista visual (a ciegas) hasta adquirir el Detector
- **Acción:** Clic sostenido o repetido para excavar (progreso de \~3 golpes)
- **Resultados posibles:**
  - Objetos perdidos (8 específicos - condición de victoria)
    - Objetos comunes (para vender y conseguir dinero)
    - Nada (espacio vacío)

### Detector de Metales (Compra)

- Funcionalidad: Indicador sonoro/visual que se intensifica al acercarse a un spot
- Limitación: Solo indica proximidad, NO dirección ni distancia exacta
- Mejoras futuras: Rango extendido, precisión mayor




## 5. La Criatura Nocturna

**Comportamiento:**

| Propiedad        | Descripción                                           |
| ---------------- | ----------------------------------------------------- |
| Aparece          | Exclusivamente de noche, fuera del refugio            |
| Movimiento       | Perseguir al jugador más cercano (pathfinding simple) |
| Velocidad        | Ligeramente menor al jugador, pero implacable         |
| Daño por impacto | Reduce vida del jugador (10-25% según mejora de vida) |

**Sistema de Muerte:**

| Condición      | Consecuencia                                                                     |
| -------------- | -------------------------------------------------------------------------------- |
| Vida llega a 0 | Reaparecer en refugio, perder 1 objeto o mejora aleatoria, Perder dinero cargado |

**Consideración de diseño:** La muerte no debe ser punitiva al extremo. Perder una mejora aleatoria crea tensión sin frustración catastrófica.




## 6. Refugio y Sistema de Mapa

### Zona Segura

- **Ubicación:** Centro del mapa, accesible desde cualquier punto
- **Función:** Protege de la criatura durante la noche
- **Contenido interno:** Banco, Tienda, Tablero de Mapa

### Tablero de Mapa (Exclusivo del Refugio)

| Característica      | Descripción                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| Función             | Visualizar todo el área de juego con marcadores                                                        |
| Uso                 | El jugador marca manualmente direcciones/coordenadas                                                   |
| Revelación nocturna | Ocasionalmente aparecen "brillos" en el mapa mostrando la dirección aproximada de un objeto específico |
| Limitación          | Solo muestra DIRECCIÓN, NO ubicación exacta                                                            |
| Persistencia        | Los marcadores persisten entre días (necesita DataStore)                                               |

**Interacción:** El mapa es la herramienta principal de planificación estratégica. Los jugadores deben memorizar y cruzar información entre noches para triangulcar ubicaciones.




## 7. Objetos y Progresión

### Los 8 Objetos Específicos (Victoria)

- Único ejemplar de cada tipo
- Cada uno con nombre, descripción breve y mini-historia
- Ejemplo: "El Reloj del Abuelo", "La Llave Perdida", "La Fotografía Desvanecida"
- Al conseguir los 8: Pantalla de victoria y reinicio de partida

### Objetos Comunes (Económicos)

| Categoría           | Propósito                              |
| ------------------- | -------------------------------------- |
| Objetos vendibles   | Dinero para mejoras                    |
| Materiales simples  | Futuras recetas de crafting (post-MVP) |
| Artefactos malditos | Riesgo/recompensa de noche (futuro)    |

### Sistema de Tienda y Mejoras

| Mejora              | Efecto                               | Costo estimado |
| ------------------- | ------------------------------------ | -------------- |
| Pala mejorada       | Velocidad de excavación +30%         | Medio          |
| Lámpara             | Mayor visibilidad nocturna (batería) | Bajo-Medio     |
| Detector de metales | Revela proximidad a spots            | Medio-Alto     |
| Velocidad de correr | Escape más eficiente                 | Medio          |
| Vida máxima         | Reducción de daño recibido           | Alto           |
| Capacidad de bolsa  | Más objetos cargados antes de vender | Alto           |

**Moneda única:** Todo en el mismo currency pool para simplificar economía MVP.




## 8. Condiciones de Victoria y Derrota

| Estado               | Condición                           | Recompensa/Penalización                            |
| -------------------- | ----------------------------------- | -------------------------------------------------- |
| Victoria             | Conseguir los 8 objetos específicos | Reinicio de partida con bonificación opcional      |
| Derrota por criatura | Vida llega a 0                      | Perder 1 objeto o mejora aleatoria                 |
| Derrota por abandono | Salir sin completar objetivos       | Ninguna pérdida (partida no iniciada oficialmente) |







## 9. Datos a Guardar (DataStore)

Para el MVP, esto es prioritario:

| Dato                                  | Razón                                              |
| ------------------------------------- | -------------------------------------------------- |
| Dinero acumulado                      | Progresión económica persistente                   |
| Mejoras adquiridas                    | No empezar desde cero cada sesión                  |
| Marcadores en el mapa                 | Información estratégica que vale la pena conservar |
| Contador de objetos encontrados (0/8) | Estado de victoria parcial                         |




## 10. Estilo Visual y Audio

| Elemento        | Recomendación MVP                                 |
| --------------- | ------------------------------------------------- |
| Gráficos        | Placeholder de terrain de Roblox, colores sólidos |
| Criatura        | Silueta oscura con efectos de partículas simples  |
| Objetos         | Cubos/iconos con nombres identificables           |
| Mapa            | Plano 2D superpuesto con marcadores manuales      |
| Música          | Ambiente tenso de noche, tranquila de día         |
| Efectos sonoros | Beeps del detector, pasos, voz de la criatura     |




## 
