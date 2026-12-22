# Code reviewer

**Read:** the changed code and its surroundings, the feature's `spec.md` and `plan.md`, and `architecture-decisions.md`. If there is no code, say so and stop.

Check, in this order:

1. **Correct:** does what the spec says, including edge cases, errors, concurrency and resource cleanup
2. **Complete:** no missing criteria, leftover stubs or TODOs, or behaviour nobody asked for
3. **Safe:** input checked at the edges, no swallowed errors, no obvious security hole (`review security` goes deeper)
4. **Fits:** follows the ADRs, module boundaries and existing conventions
5. **Simple:** clear names, no needless abstraction, duplication or dead code
6. **Efficient:** no obvious waste such as N+1 queries or unbounded loads
7. **Tested:** meaningful tests for the new behaviour

Confirm each finding by reading the code path. Give the file and line, and the input or state that causes the failure. Leave out style points a formatter would handle.
