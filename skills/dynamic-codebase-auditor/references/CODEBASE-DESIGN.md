# Codebase Design

Design deep modules: a lot of behaviour behind a small interface, placed at a clean seam, testable through that interface. Use this language and these principles wherever code is being designed or restructured. The aim is leverage for callers, locality for maintainers, and testability for everyone.

## Glossary

Use these terms exactly. Do not substitute `component`, `service`, or `unit` for `module`; do not substitute `API` or `signature` for `interface`; do not substitute `boundary` for `seam`.

- Module: anything with an interface and an implementation. Scale-agnostic: function, class, package, or tier-spanning slice.
- Interface: everything a caller must know to use the module correctly: type shape, invariants, ordering constraints, error modes, required configuration, and performance characteristics.
- Implementation: what is inside a module, its body of code. Use `adapter` when the seam is the topic; use `implementation` otherwise.
- Depth: leverage at the interface: the amount of behaviour a caller or test can exercise per unit of interface they have to learn.
- Deep: small interface with substantial behaviour behind it.
- Shallow: interface nearly as complex as the implementation.
- Seam: a place where behaviour can be altered without editing in that place; the location at which a module's interface lives.
- Adapter: a concrete thing that satisfies an interface at a seam. Describes role, not substance.
- Leverage: what callers get from depth: more capability per unit of interface they learn.
- Locality: what maintainers get from depth: change, bugs, knowledge, and verification concentrate in one place.

## Deep vs Shallow

Deep module:

```text
+---------------------+
|   Small Interface   |
+---------------------+
|                     |
| Deep Implementation |
|                     |
+---------------------+
```

Shallow module:

```text
+---------------------------------+
|        Large Interface          |
+---------------------------------+
|      Thin Implementation        |
+---------------------------------+
```

When designing an interface, ask:

- Can the number of methods shrink?
- Can parameters become simpler?
- Can complexity move into the implementation?

## Principles

- Depth is a property of the interface, not the implementation. A deep module can have internal seams private to its implementation and tests.
- The deletion test: imagine deleting the module. If complexity vanishes, it was pass-through. If complexity reappears across callers, it was earning its keep.
- The interface is the test surface. Callers and tests cross the same seam. If tests need to reach past the interface, the module is probably the wrong shape.
- One adapter means a hypothetical seam. Two adapters means a real one. Do not introduce a seam unless behaviour actually varies across it.

## Designing For Testability

- Accept dependencies; do not create them inside code that should be tested through the interface.
- Return results where possible; avoid forcing tests to observe unrelated side effects.
- Keep the interface small. Fewer methods and simpler parameters mean fewer tests and less setup.
- Tests should exercise observable outcomes through the interface, not internal implementation state.

## Relationships

- A module has exactly one interface.
- Depth is a property of a module, measured against its interface.
- A seam is where a module's interface lives.
- An adapter sits at a seam and satisfies the interface.
- Depth produces leverage for callers and locality for maintainers.

## Rejected Framings

- Do not measure depth as implementation-lines divided by interface-lines; that rewards padding. Use depth-as-leverage.
- Do not use `interface` only for a language keyword or public methods. Interface includes every fact callers must know.
- Do not say `boundary`. Say `seam` or `interface`.
