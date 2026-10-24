export const meta = {
  name: 'modo-dificil-implementar',
  description: 'Implementar el modo difícil rebanada por rebanada (Sonnet) con verificación (Haiku máx.)',
  phases: [
    { title: 'Implementar', detail: 'Sonnet, una rebanada a la vez', model: 'sonnet' },
    { title: 'Verificar', detail: 'Haiku esfuerzo máximo', model: 'haiku' },
    { title: 'Corregir', detail: 'Sonnet arregla lo que encontró Haiku', model: 'sonnet' },
  ],
}

const WT = '/home/tush/Documentos/Roblox/objetos-perdidos.worktrees/modo-dificil'
const SLICES = args.slices

const CTX =
  `Work ONLY inside the git worktree ${WT} (cd there first; never touch /home/tush/Documentos/Roblox/objetos-perdidos itself, never commit, never push, never run git reset/clean/checkout).\n` +
  `Sources of truth, read them first:\n` +
  `- ${WT}/docs/modo-dificil.md (hard-mode design, Spanish)\n` +
  `- ${WT}/docs/modo-dificil-decisiones.md (decisions that OVERRIDE the plan where they conflict)\n` +
  `- ${WT}/docs/modo-dificil-plan.json (plan.slices[] by id; plan.principles; plan.mode_flag; critics[] with known mistakes in the plan)\n` +
  `- ${WT}/docs/modo-dificil-progreso.md (what earlier slices already did)\n` +
  `Previous slices are already implemented in the working tree: read the existing code (git diff main --stat, then the files) instead of assuming. ` +
  `Follow AGENTS.md strictly (class+singleton with start(), nothing runs at import, no import cycles, numbers in Config.HardMode, text in story/hard/, models in appearances/, Theme+Ui for UI, Ui.icon never text symbols, server authoritative with typeIs validation, functions under ~100 lines, explicit readable code matching surrounding style, Spanish comments like the rest of the code). Normal mode must behave exactly as before.`

const VERDICT = {
  type: 'object',
  properties: {
    build_green: { type: 'boolean' },
    check_green: { type: 'boolean' },
    issues: { type: 'array', items: { type: 'object', properties: {
      severity: { type: 'string', enum: ['blocker', 'major', 'minor'] },
      file: { type: 'string' },
      problem: { type: 'string' },
      fix: { type: 'string' },
    }, required: ['severity', 'file', 'problem', 'fix'] } },
  },
  required: ['build_green', 'check_green', 'issues'],
}

const results = []
for (const [i, id] of SLICES.entries()) {
  const n = args.startIndex + i
  phase('Implementar')
  const impl = await agent(
    `${CTX}\n\nYOUR TASK: implement slice #${n} with id "${id}" from the plan (find it in plan.slices). Apply every correction from modo-dificil-decisiones.md and the relevant critics entries. ` +
    `If something the slice needs from an earlier slice is missing, add the minimal version now. If the plan is wrong about existing code, trust the code. ` +
    `When done: run \`npm run format\`, then \`npm run build\` and \`npm run check\` in ${WT} until both pass. ` +
    `Then update ${WT}/docs/modo-dificil-progreso.md: tick slice ${n} ([x]) and add under it 2-6 short bullets (Spanish) with what was done, files created, anything deferred, and how to test it in Studio. ` +
    `Return a concise Spanish summary: files created/modified, deviations from the plan, what is NOT done, how to test.`,
    { label: `impl:${n}:${id}`, phase: 'Implementar', model: 'sonnet', effort: 'high' },
  )

  let verdict = null
  for (let round = 1; round <= 2; round++) {
    verdict = await agent(
      `${CTX}\n\nYou are a strict reviewer. Slice #${n} "${id}" was just implemented. Implementer summary:\n${impl}\n\n` +
      `1) Run \`npm run build\` and \`npm run check\` in ${WT} and report whether they pass (paste the first error if not).\n` +
      `2) Review the changes of this slice (git diff main and untracked files under src/; focus on files this slice touched) against: the slice acceptance criteria in the plan, the design doc sections it covers, modo-dificil-decisiones.md, and AGENTS.md rules (import layering: nothing outside src/game/server/hard or src/game/client/hard imports from hard/ except main.server.ts/main.client.ts; no cycles; text in story/; Config numbers; normal mode unchanged; server validation of remotes).\n` +
      `3) Look for real bugs: wrong API usage, nil access, leaked connections not cleaned on Run.restarted, logic that contradicts the doc numbers, normal-mode regressions.\n` +
      `Do NOT edit files. Report only concrete, verified issues (cite file:line). Minor style nits only if they break AGENTS.md rules.`,
      { label: `verif:${n}:${id}:r${round}`, phase: 'Verificar', schema: VERDICT, model: 'haiku', effort: 'max' },
    )
    const serious = verdict ? verdict.issues.filter(x => x.severity !== 'minor') : []
    if (verdict && verdict.build_green && verdict.check_green && serious.length === 0) break
    if (!verdict) break
    await agent(
      `${CTX}\n\nSlice #${n} "${id}" was reviewed. Fix these verified issues (re-check each against the code first; skip any that is wrong and say why):\n${JSON.stringify(verdict)}\n` +
      `Also fix minor ones if cheap. Then run \`npm run format\`, \`npm run build\` and \`npm run check\` until green, and update the slice bullets in docs/modo-dificil-progreso.md if anything changed. Return a short Spanish summary of what you fixed.`,
      { label: `fix:${n}:${id}:r${round}`, phase: 'Corregir', model: 'sonnet', effort: 'high' },
    )
  }
  results.push({ n, id, impl, verdict })
  log(`Rebanada ${n} (${id}) lista`)
}
return results
