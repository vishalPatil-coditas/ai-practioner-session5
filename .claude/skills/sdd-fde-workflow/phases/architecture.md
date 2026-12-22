# 3. Architecture

**Goal:** choose the simplest design that meets the requirements, and record why.
**Needs:** `problem-statement.md`, `requirements.md`
**Creates:** `docs/sdd/plan.md`, `docs/sdd/tasks.md`, `docs/sdd/architecture-decisions.md`

## Steps

1. Find the existing tech stack. If there is none, ask. Offer 2–4 full stacks that suit the requirements, not one question per library.
2. Ask about any other choice that is costly to reverse, such as hosting model, data store or auth provider.
3. Design components, data and interfaces. Add a component only if a requirement needs it.
4. Write the three docs.

## Document outlines

**plan.md**
- **Tech stack:** the choice for each layer, with versions where they matter
- **Overview:** a small Mermaid diagram and one line per component
- **Data model:** main entities and relationships
- **Interfaces:** main APIs, events and external systems
- **Cross-cutting:** auth, errors, logging, configuration
- **Requirement coverage:** each `REQ` and `NFR`, and the component that meets it
- **Delivery order:** milestones
- **Risks and open questions**

**architecture-decisions.md**: one short entry per real decision
- `ADR-01`: title, status, covers (IDs), context, decision, options rejected and why, consequences

**tasks.md**: project-level work only; feature tasks come in phase 8
- `- [ ] T-01 <task> (covers NFR-01, ADR-02; depends on: none)`

**Done when:** every `REQ` and `NFR` maps to a component, or is listed as a gap.
