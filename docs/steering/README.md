# Steering

Ground rules for every AI agent in this repository. Edit rules here only.

Every agent tool has its own config file. Each one is a thin pointer to the files in this folder. A pointer holds no rule text. See the table below. To change a rule, change the file here. To add a core file, add it here, then add it to every pointer set. `pnpm check:steering` fails when a pointer set misses a file.

## Core files

| File | Mode | Applies to |
|---|---|---|
| `project-context.md` | always | everything |
| `agent-workflow.md` | always | everything |
| `code-quality.md` | always | everything |
| `architecture.md` | always | everything |
| `testing.md` | always | everything |
| `security.md` | always | everything |
| `git-and-prs.md` | always | everything |
| `typescript.md` | match | `**/*.ts`, `**/*.tsx` |
| `errors-and-logging.md` | match | `apps` and `packages` source |
| `dependencies.md` | match | `**/package.json` |
| `aws-cdk.md` | match | `infra/**` |
| `ui-ux.md` | match | `apps/web`, `packages/ui`, `e2e` |
| `ui-ai-slop-checklist.md` | match | UI components and styles |
| `ui-copy.md` | match | UI components and styles |
| `accessibility-performance.md` | match | `apps/web`, `packages/ui`, `e2e` |
| `manual-testing.md` | manual | writing and running manual test cases |
| `issue-writing.md` | manual | writing stories, tech tickets and bugs |

Front matter of a core file: `mode` (`always`, `match`, `manual`), `globs` (for `match`), `description`.

## Pointer files

| Harness | Pointer files | How the content is loaded |
|---|---|---|
| AGENTS.md standard (Codex, Cursor, Copilot, Amp, Jules, Zed, Junie, Devin and others) | `AGENTS.md` | Lists paths. Agent opens them |
| Claude Code | `CLAUDE.md` | `@path` import for always-on files |
| Gemini CLI | `GEMINI.md` | `@./path` import for always-on files |
| Kiro | `.kiro/steering/*.md` | `#[[file:path]]` reference, with inclusion modes |
| Cursor | `.cursor/rules/*.mdc` | `@path` mention, with `alwaysApply` and `globs` |
| GitHub Copilot | `.github/copilot-instructions.md`, `.github/instructions/*.instructions.md` | Lists paths, with `applyTo` |
| Windsurf | `.windsurf/rules/*.md` | Lists paths, with `trigger` |
| Cline | `.clinerules/*.md` | Lists paths, with `paths` |
| Roo Code | `.roo/rules/*.md` | Lists paths |
| Continue | `.continue/rules/*.md` | Lists paths, with `alwaysApply` and `globs` |
| Aider | `CONVENTIONS.md`, `.aider.conf.yml` | `read:` loads always-on files, `CONVENTIONS.md` lists the rest |

Harnesses without an import syntax get a list of paths and the instruction to open them first.
