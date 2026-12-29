local process = require("@lune/process")

local result = process.exec("node", { "tools/check-imports.mjs" }, { stdio = "forward" })
assert(result.ok, "Falló el análisis de imports del Luau compilado")
