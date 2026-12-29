---
name: lunarc-review
description: Revisar cambios de Luau o TypeScript con poco contexto. Usar al evaluar un diff, una rama o una regresión sin cargar el repositorio completo.
---

# Revisar un cambio con evidencia

1. Aclara el alcance de la revisión. Para cambios locales consulta `git status --short`, `git diff --stat` y `git diff --cached --stat`. Para una rama usa la base de comparación solicitada. Ten en cuenta los archivos nuevos que aún no están en el índice.
2. Prioriza autoridad de servidor, datos persistentes y código compartido. Examina un archivo cada vez con `git diff -U3 -- RUTA` o su variante `--cached`. Sigue una función modificada hasta sus llamadas y pruebas. Abre más contexto solo si una conclusión depende de él.
3. Comprueba en qué lugares se replica el cambio con `lunarc why RUTA`. Busca una entrada o secuencia concreta que cambie el resultado. Ejecuta solo pruebas pertinentes en proyectos de confianza. Revisa una salida grande con `lunarc context --from INFORME` y vuelve a las líneas necesarias.
4. Informa primero de fallos introducidos con ubicación, escenario e impacto. Separa lo observado de hipótesis, estilo y problemas ya existentes. Si no hay hallazgos, señala la cobertura real y una incertidumbre concreta.

Una revisión de solo lectura deja el índice, las fuentes y las preferencias del usuario intactos. No pegues claves, trazas enteras ni el parche completo en la respuesta.
