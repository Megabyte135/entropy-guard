# Deepening

Use this when a cluster of shallow modules has dependencies. Classify dependencies before proposing a deepened module, because the category determines test strategy across the seam.

## Dependency Categories

### In-process

Pure computation, in-memory state, no I/O.

Recommendation shape: merge the shallow modules and test through the new interface directly. No adapter needed.

### Local-substitutable

Dependencies with local test stand-ins, such as PGLite for Postgres or an in-memory filesystem.

Recommendation shape: deepen if the stand-in exists. Test the deepened module with the stand-in running in the suite. Keep the seam internal; do not expose a port at the external interface.

### Remote But Owned: Ports And Adapters

Owned network dependencies, such as internal HTTP, gRPC, or queue traffic.

Recommendation shape: define a port at the seam, implement an HTTP/gRPC/queue adapter for production and an in-memory adapter for tests, so the logic sits in one deep module even though execution crosses a network.

### True External: Mock

Third-party dependencies such as payment, email, SMS, or hosted analytics vendors.

Recommendation shape: the deepened module takes the external dependency as an injected port. Tests provide a mock adapter.

## Seam Discipline

- One adapter means a hypothetical seam. Two adapters means a real one.
- Do not introduce a port unless at least two adapters are justified, usually production plus test.
- A single-adapter seam is indirection.
- A deep module can have internal seams private to its implementation and tests.
- Do not expose internal seams through the external interface just because tests use them.

## Testing Strategy

Replace, do not layer:

- Old tests on shallow modules become waste once tests at the deepened module's interface exist.
- Write new tests at the deepened module's interface.
- The interface is the test surface.
- Assert observable outcomes through the interface, not internal state.
- Tests should survive internal refactors. If a test changes when the implementation changes, it is testing past the interface.
