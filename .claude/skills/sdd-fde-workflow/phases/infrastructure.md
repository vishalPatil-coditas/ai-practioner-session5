# 5. Infrastructure

**Goal:** plan how the system will be built, deployed and run.
**Needs:** `requirements.md` (NFRs above all), `plan.md`, `architecture-decisions.md`
**Creates:** `docs/sdd/infra-plan.md`

**Plan only.** Don't write Terraform, pipeline files or Dockerfiles. Don't run cloud or infrastructure commands. Short illustrative snippets inside the doc are fine.

## Steps

1. Use the hosting and CI tools the project already has. If they aren't settled, ask about cloud provider, CI/CD tool, environments and budget.
2. Size the plan to the project. A small app doesn't need a multi-region cluster.
3. Write the doc.

## Document outline

- **Overview:** where each component from `plan.md` runs
- **Environments:** purpose, differences, who can access each
- **CI/CD:** stages, checks that block a merge, approvals
- **Terraform:** modules, state storage and locking, how environments are separated
- **Deployment:** strategy, database migrations, rollback steps
- **Secrets and access:** where secrets live, least privilege
- **Monitoring:** logs, metrics, alerts with thresholds, who responds
- **Backup and recovery:** targets, if an NFR asks for them
- **Cost:** a rough estimate with its basis, or "not estimated"
- **NFR coverage:** each relevant `NFR` and what meets it
- **Risks and open questions**

**Done when:** an engineer could build it from the doc without asking what was meant.
