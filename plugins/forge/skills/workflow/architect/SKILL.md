---
name: architect
description: "Sketch types, signatures, and module structure before code, then stay in the loop while implementation fills in. Use for /architect, 'architect this', 'design this', or non-trivial work where jumping to code would lock in the wrong shape."
disable-model-invocation: true
argument-hint: "[task]"
---

# Architect

Before writing code, trace every system the change touches, then sketch two different shapes for it (types, signatures, module boundaries) and pick the one where each piece of state has one owner, each task has one way to do it, and callers need to know least. Redesign instead of patching if workarounds repeat.

Docs first. Before you sketch, read the official documentation, the platform guidelines and the official example or template of each framework, library, service and platform the change touches, at its latest stable version. Use the names, file layout and structure they use. When the docs recommend a shape for the problem, one of the two shapes is that shape. Between two shapes that pass the test above, pick the one that follows the docs more closely, and name each deviation from the docs with its reason.

Cases of normal use only. Code handles a case only when it occurs in normal use. A case occurs in normal use when a caller passes the value, a system boundary (network, file, user input) lets it in, an acceptance criterion asks for it, or an observed bug shows it. A rare race, a coincidence of several actors or the leftovers of a run that stopped halfway do not count, unless an acceptance criterion or an observed bug names them. Any other case gets no type and no signature.

For a large or contested design, run the **arena** skill instead of sketching alone.
