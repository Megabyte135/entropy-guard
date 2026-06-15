# Static Analysis Toolbox

Use the smallest installed toolset that can produce source-linked facts. Prefer deterministic commands and structured outputs.

## Universal Inventory

- `rg --files`: fastest file inventory.
- `find`: fallback file inventory.
- `git ls-files`: tracked files and generated/vendor separation when a Git repository exists.
- `git status --short`, `git rev-parse --abbrev-ref HEAD`, `git rev-parse HEAD`: repository context.
- `scc`, `tokei`, or `cloc`: language and size summary.
- `jq`: JSON validation and transformation.
- `yq`: YAML/TOML/XML-like config extraction when installed.
- `sqlite3`: read SQLite `.schema` and metadata for local DB artifacts.

## Language-Aware Discovery

- `semgrep`: static pattern search for routes, handlers, security patterns, and framework conventions.
- `ast-grep`: AST-level symbol discovery when available.
- `universal-ctags`: multi-language symbol index.
- `tree-sitter`: parsing and symbol extraction when configured.

## Dependency and Module Graphs

Use only when the relevant ecosystem files exist:

- JavaScript/TypeScript: `npm ls --json --all`, `pnpm list --json`, `yarn info`, `madge`, `depcruise`.
- Python: `python -m pip inspect`, `pydeps`, parse `pyproject.toml`, `requirements*.txt`, `Pipfile`, and `poetry.lock`.
- Go: `go list -json ./...`, `go mod graph`.
- Rust: `cargo metadata --format-version 1`, `cargo tree`.
- Java/Kotlin: `mvn dependency:tree`, `gradle dependencies`, parse `pom.xml`, `build.gradle`, `build.gradle.kts`.
- .NET: `dotnet list package`, parse `.csproj` and `.sln`.
- Ruby: `bundle list`, parse `Gemfile.lock`.
- PHP: `composer show --format=json`.

If commands would download dependencies or build the project, skip them and parse manifests instead.

## Database and Data Structures

Search for:

- SQL migrations and schema dumps: `migrations/`, `schema.sql`, `*.up.sql`, `*.down.sql`.
- ORM schemas: Prisma, Drizzle, TypeORM, Sequelize, Django models, Rails migrations, SQLAlchemy/Alembic, EF Core migrations, Diesel, SeaORM, GORM.
- DTO and API contracts: OpenAPI, GraphQL schemas, protobuf, Avro, JSON Schema, Zod, Pydantic, Serde structs, TypeScript interfaces, Kotlin data classes, Java records.
- Config schemas and state machines: enum definitions, transition tables, validation schemas, policy files.

## Drift Detection

Extract claims from documentation and compare them to code/config evidence:

- entrypoints mentioned in docs must exist;
- commands must exist in package scripts, Makefiles, task files, or scripts;
- database tables/fields must exist in schemas or migrations;
- tests described in docs must exist in test inventory;
- feature claims should map to source files, handlers, or docs database records when available.

Classify every claim as `confirmed`, `inferred`, `unknown`, `stale`, or `unsupported`.

## Visualization

Prefer simple deterministic outputs:

- Mermaid text embedded in HTML for high-level architecture.
- Graphviz `dot` only when installed and useful.
- HTML tables for entities, flows, tests, and drift.
- No external CDN dependencies in the generated dashboard.
