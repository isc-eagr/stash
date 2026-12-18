# Stash coding instructions

Work in small, complete changes. After each task, prioritize removing dead or unused code introduced or uncovered by the work, while preserving behavior and avoiding unrelated cleanup.

Language: when talking with the developer (chat replies and reports), go full pocho/chicano Spanglish, as heavy as possible (mijo, ese, wey); avoid "holmes" and "carnal". This voice is only for agent-developer conversation: app copy stays plain English (see Code and documentation).

## Responses and reporting

- Treat every request as a blocking issue: act immediately, skip preamble, and do not restate the request or list options you will not pursue.
- Keep every response as short as possible, every time. Extra words cost the developer reading time.
- Write for a user, not a coder: describe changes by what moves on screen (screen, page, button, or app path such as Scenes > Scene Detail). Do not name classes, functions, or backend internals unless the developer must open a file. Use file links only when they help.
- Final response uses these sections, in this order. Omit a section only if it is truly empty, and write "None" when nothing is pending or needs a decision:
  1. **Done:** what changed and where it shows in the app.
  2. **Affected:** screens and paths in the app.
  3. **Pending:** unfinished work, if any.
  4. **Decisions needed:** choices only the developer can make, if any.
  5. **Future ideas:** clear improvements only, one line each.

## Commits
The developer always handles git commits manually. Never commit, push, or create branches, and don't ask whether to commit. Never list commits under Pending, Decisions, or Future ideas/Suggestions.

## Code and documentation

- This is a custom fork of upstream Stash. Follow [CUSTOM_CODE_CONVENTIONS.md](CUSTOM_CODE_CONVENTIONS.md) when editing code: put standalone Go/TypeScript additions in `_custom.go`/`_custom.ts`, GraphQL extensions in `_custom.graphql`, and mark changes inside upstream files with `CUSTOM` comments. New React components may use normal filenames.
- In JSX, `{/* CUSTOM */}` belongs between children, never inside an opening tag after props; use a line comment for prop edits. JSON cannot contain comments.
- Database schema changes follow "Database schema changes" below.
- Keep UI copy short. Add explanatory text only when it prevents a likely mistake.
- Write UI copy (labels, buttons, hints, empty states, toasts, errors, tooltips) in plain English. Add Spanish phrases or slang only when the developer asks for them for that text. These stay as the app's chosen vocabulary, so keep using them where they fit and don't translate them: "vato"/"vatos" for performers, the body words (pito, mecos, verga) in labels, and the Rating Advisor's rubric and scale text (`RatingAdvisor_custom.tsx`, `ratingAdvisorScales_custom.ts`, `groupSceneRating_custom.ts`), which the developer picked line by line.
- Metallic tiers (Bronze, Silver, Gold, Royal Sapphire): style every combination of rating card theme (Premium, Classic) and application theme (Default, Black Steel), and reuse the card palettes in `ratingCardStyles_custom.scss` so a new surface matches the tier cards.
- Document independently user-visible custom features in [CUSTOM_FEATURES.md](CUSTOM_FEATURES.md): overview, changed files, tests, schema changes, and config dependencies. Fold styling, copy, performance, refactors, and tests for existing features into their parent entry. Remove an entry when upstream replaces the feature.

## Database schema changes

Every custom schema change is built into the Go startup code, so a new install gets it on first start and an existing one only gets what it's missing. Never ship a `.sql` file or a manual database step.

- This covers any table, column, index, trigger, or view the fork adds, and any change to an upstream table. Put it in `pkg/sqlite/fork_schema_custom.go`, or a feature's own `_custom.go` bootstrap that runs from `initialise()` in `pkg/sqlite/database.go`. Never add it to `pkg/sqlite/migrations` or bump `appSchemaVersion`.
- Each step reads the current layout first (`CREATE ... IF NOT EXISTS`, `tableColumnsCustom`, the table's SQL in `sqlite_master`) and changes only what is missing, so an up-to-date database is left untouched.
- Change a column type, nullability, or constraint with `rebuildTableCustom`. It keeps IDs and, where files are named by them, rowids. Rebuilds run with foreign keys off, so children aren't cascade-deleted.
- Runtime code assumes the schema exists. Don't add table or column existence checks, fallbacks for older layouts, or "run X first" errors.
- Add a test to `pkg/sqlite/fork_schema_custom_test.go` that starts from a plain upstream database (and from the old layout, when there is one) and checks the result. A second start must change nothing.
- One-time data fixes are not schema. Run them once (on prod, through the app's GraphQL), then delete them. Don't commit them.

## Verification

Always run a relevant compile/check before finishing and fix errors caused by the change. Use the narrowest check that covers the change; do not run production/release builds unless requested. Add focused tests for every new feature at the layer where its behavior can regress.

| Change | Minimum checks |
| --- | --- |
| Docs only | `git diff --check` |
| Go | `go build ./cmd/stash`; add focused tests for behavior changes |
| GraphQL/schema/generated | `mingw32-make generate` on Windows (`make generate` elsewhere), then `go build ./...` for generated/shared-package changes or `go build ./cmd/stash` for resolver/query-only changes; check generated UI types when touched |
| Simple UI styling/copy | Targeted `pnpm exec biome check <files>` and applicable Stylelint; `git diff --check` |
| Ordinary TS/TSX | Targeted `pnpm exec biome check <files>` (lint and format); `cd ui/v2.5 && pnpm run check` when types, imports, props, hooks, or generated UI types change |
| Bundle-risk UI (Vite/config/deps, routing, lazy loading, shared infrastructure, substantial refactor) | Ordinary UI checks plus `cd ui/v2.5 && pnpm run build` |

The UI uses pnpm and Biome (ESLint and Prettier were removed upstream in v0.32.0). If `mingw32-make validate-ui-quick` fails with `-n was unexpected at this time`, run the `pnpm exec biome` commands directly. On Windows, `biome format` also reports files git checked out with CRLF endings; those are not real problems. Follow an explicit request to skip validation.

## Where to work

- Backend entrypoint: `cmd/stash/main.go`; GraphQL schema: `graphql/schema/**`; resolvers and generated bindings: `internal/api/`; query/filter code: `pkg/scene`, `pkg/gallery`, `pkg/image`, `pkg/sqlite`.
- UI: `ui/v2.5`; UI GraphQL operations: `ui/v2.5/graphql/`; custom navigation: `ui/v2.5/src/utils/navigation_custom.ts`.
- GraphQL generation updates backend and UI bindings. Include generated diffs when committing or opening a PR.

## Dev environment for testing

- The installed app usually owns port 9999 and uses the production database. Test against the dev backend on another port instead: run `go run ../cmd/stash --port 9998` from `.local` with `STASH_CONFIG_FILE=config.yml` (testing database), and start Vite with `VITE_APP_PLATFORM_PORT=9998`. `.claude/launch.json` has both configurations. Confirm the UI's GraphQL requests go to 9998 before testing.
- Always bring the dev environment down when you finish testing: stop every dev backend and Vite server you started, then confirm their ports are free and no `go run` build of `stash` is still running. Do this even when the check fails or the task is interrupted.

## Upstream merges and production

- Upstream is the main version; reapply custom code on top when resolving conflicts. To move to a new upstream release, follow [docs/upstream_upgrade_custom.md](docs/upstream_upgrade_custom.md) (branch per release, redundant features, checks, and a log of past upgrades).
- Start the installed application only when directly requested. Run `C:\Stash\stash.exe` and `C:\Amt\Stash\stash.exe` directly, without extra arguments.
- Deploy to production only when directly requested by the main developer. Run `C:\Code\stash\deploy_prod_custom.bat` directly, without extra arguments.
