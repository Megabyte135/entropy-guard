# Static Analysis Toolbox

Use only the smallest installed toolset needed for a module-level overview.

## Default Commands

- `rg --files`: file inventory.
- `git ls-files`: tracked files when available.
- `git status --short`, `git rev-parse --abbrev-ref HEAD`, `git rev-parse HEAD`: repo context.
- `find`: fallback inventory.
- `jq` and `yq`: parse structured configs when installed.

## Optional Commands

Use only when the repo is too large or module boundaries are unclear:

- `scc`, `tokei`, or `cloc`: language/size summary.
- `semgrep` or `ast-grep`: route, handler, schema, or framework discovery.
- `ctags`: broad symbol index.
- Ecosystem metadata commands such as `cargo metadata`, `go list`, or `npm ls --json` only if they do not build, install, or download.

## Rules

- Do not run the application, migrations, dev servers, destructive commands, network calls, or full test suites.
- Skip generated/vendor/build/cache/dependency directories.
- Prefer manifests, configs, entrypoints, scripts, CI, schemas, and top-level module directories.
- Stop once the 5-12 main modules are clear.
