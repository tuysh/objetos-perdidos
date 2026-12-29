---
name: lunarc-data
description: Revisar guardado y migraciones de datos en Roblox. Usar con DataStoreService, UpdateAsync, reconexión, perfiles, sesiones simultáneas o pérdida de progreso.
---

# Conservar el progreso ante fallos

Dibuja el ciclo de un perfil desde que entra el jugador hasta que sale. Distingue una lectura que confirma que no hay datos de una llamada que ha fallado. Ante un fallo evita guardar un perfil vacío encima del anterior.

- Encapsula el almacén en el servidor e inyecta una implementación en memoria para pruebas. Define versión del esquema, tipos, límites, valores iniciales y migraciones repetibles. Conserva campos compatibles y protege versiones futuras desconocidas.
- Usa una transformación de `UpdateAsync` que pueda repetirse sobre el último valor, sin esperas ni efectos externos. Devolver `nil` cancela la escritura. Usa un identificador estable para detectar operaciones ya aplicadas. Una transacción sobre una clave no hace atómicas varias claves.
- Trata errores con `pcall`, presupuesto de solicitudes y reintentos limitados con espera creciente. Coordina autoguardado, salida y cierre sin escrituras concurrentes para el mismo perfil. Revisa cómo se evita que una sesión antigua sobrescriba otra.
- Simula con datos ficticios dos sesiones, una migración repetida, lectura fallida y respuesta perdida tras guardar. Comprueba que se mantiene el saldo y que un premio se entrega una sola vez.

Entrega el cambio de esquema y un plan de vuelta atrás compatible con datos ya migrados. Nunca actives acceso a datos de producción para probar. [Almacenes de datos](https://create.roblox.com/docs/cloud-services/data-stores).
