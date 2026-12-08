Owner instructions (2026-12-08, before sleeping):
1. Finish the CURRENT mission first: graphics phases (Etapa 0, Fases A-E, final verification) on feat/site-gamefication, one commit per phase, no push.
2. ONLY AFTER that, start the PERF mission (perf-mission.txt here). Do not ask questions: pick the recommended option and note it.
3. Usage limit resets ~04:50; resume where stopped.
Harness state: headless Chrome on :9431 (BU_NAME=perf BU_CDP_URL=http://127.0.0.1:9431), tools/qa/look-probe.py + framings.json, scene.js __qaView hook.
OVERRIDE (owner, later message): NO COMMITS AT ALL until the owner explicitly says so. This replaces "one commit per phase" and the perf mission's "commit per optimization" and branch work. Instead, save each phase/optimization as a patch: git diff > .claude/queue/<n>-<name>.patch (cumulative state stays in the working tree). Do not switch branches.
