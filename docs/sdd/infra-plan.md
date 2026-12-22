# Infrastructure plan: production incident response

Sources: [requirements.md](requirements.md), [plan.md](plan.md), [architecture-decisions.md](architecture-decisions.md). AWS behaviour and prices were checked on 2026-12-22.

**Settled for this plan:** GitHub Actions; local, staging and production; AWS Mumbai (`ap-south-1`); about $100 a month.

## Overview

One dedicated AWS account and one VPC. Staging and production share the VPC and one load balancer to fit the budget. Each has its own app service, database, secrets and IAM roles.

```mermaid
flowchart LR
  U[Browser] -->|HTTPS| ALB[Shared load balancer]
  ALB --> S[Staging app task]
  ALB --> P[Production app task]
  S --> SD[(Staging DB)]
  P --> PD[(Production DB)]
  SCH[EventBridge Scheduler] --> J[Job task]
  J --> PD
  P --> SES[Amazon SES]
  J --> SES
```

| Component | Runs on |
|---|---|
| Web app and API | ECS Express Mode service (Fargate, ARM64), one per environment |
| Database | RDS for PostgreSQL 18, `db.t4g.micro`, single zone, 20 GB gp3 with storage autoscaling to 50 GB |
| Scheduled job | EventBridge Scheduler, every 5 minutes, one-off Fargate task |
| Migrations, admin seed | One-off Fargate task started by the release workflow or an admin |
| Email | SES, called with the task's IAM role (no SMTP password) |
| Images | One ECR repository, immutable tags (git commit SHA) |

**Network**
- Two public subnets in two zones: load balancer and tasks. Tasks get public IPs for outbound traffic, so no NAT gateway is needed. Their security groups accept traffic only from the load balancer.
- Two private subnets with no internet route: databases. Each database accepts port 5432 only from its own environment's tasks.
- The app uses the AWS-provided HTTPS address (`….ecs.ap-south-1.on.aws`). A custom domain is possible later but means editing the load balancer rule outside Express Mode.

**One image** serves the app, migrations, seed and job; only the command differs. It must therefore include the Prisma CLI, the migrations, the job entry point and the RDS certificate bundle (database connections verify TLS).

## Environments

| | Local | Staging | Production |
|---|---|---|---|
| Purpose | Development | Try releases and migrations; load test; restore drill | Real incidents |
| App | `next dev` | 0.25 vCPU, 0.5 GB, 1 task | 0.5 vCPU, 1 GB, 1 to 2 tasks (CPU target 60%) |
| Database | PostgreSQL in Docker Compose | Own RDS, 7-day backups | Own RDS, 35-day backups, deletion protection |
| Email | Mail catcher | SES, allow-listed addresses only | SES |
| Scheduled job | Run by hand | Schedule off; turn on to test | Every 5 minutes |
| Data | Made up | Made up; never a production copy | Real |
| App access | Developer | Team test accounts | Invited users |
| AWS access | None | Admins | Admins |

SES production access applies to the whole account and region, so the mailer needs an `EMAIL_ALLOWLIST` setting to stop staging emailing real people (part of T-06).

For the load test (T-12), raise staging to the production size first.

## CI/CD

| Workflow | Trigger | Steps |
|---|---|---|
| `ci` | Pull request | Install, lint, type check, unit tests; integration tests on a fresh PostgreSQL with all migrations applied; schema-to-migration drift check; dependency audit; app build and image build; `terraform fmt`, `validate` and `plan` |
| `release-staging` | Merge to `main` | Build and push the ARM64 image (ARM runner); deploy to staging |
| `release-production` | Started by hand with a commit SHA | Check the SHA passed staging; deploy the same image to production |

**Deploy steps** (both environments; one at a time per environment)

1. Register a new revision of the `migrate` task definition with the new image. Run it and wait. Stop if the exit code is not 0.
2. Update the Express service image. Wait until the deployment succeeds.
3. Register a new revision of the `job` task definition with the new image.
4. Smoke test: `/api/health` returns 200, the sign-in page loads and an unauthenticated `/api/incidents` returns 401.

**Merge rules:** all `ci` checks pass and one review. End-to-end tests are added to the checks once the e2e phase defines them.

**Approval:** starting `release-production` is the approval. Required-reviewer gates on private repositories need GitHub Enterprise.

**GitHub rules (required before any deploy role exists)**

A private repository needs a paid plan for these; use GitHub Team. Without them, anyone with write access can deploy to production.

| Setting | Value |
|---|---|
| Branch rules on `main` | Pull request with one review and passing `ci`; no direct or force pushes |
| Environments `staging` and `production` | Deployment branches: `main` only |

Prove it in T-09: a workflow on another branch that names `environment: production` must be refused.

**AWS sign-in:** GitHub OIDC, no stored keys.

| Role | Used by | May |
|---|---|---|
| `ci-plan` | `ci` | Read resources and Terraform state |
| `deploy-staging` | `release-staging` | Push images; register and run tasks; update the staging service |
| `deploy-production` | `release-production` | The same for production, without image push |

Trust policies name this repository. Each deploy role trusts only its own GitHub environment: match the exact `sub` value with `StringEquals`, no wildcards.

- The `sub` of a job that names an environment does not include the branch. The `main` limit comes only from the environment rule above, not from AWS.
- Repositories created after 2026-07-15 add owner and repository IDs to `sub` by default, so copy the value from a real token.

## Terraform

Terraform 1.17, AWS provider 6.75 or later 6.x. Pin both and commit the lock file.

```text
infra/
  bootstrap/            state bucket (applied once, local state)
  shared/               VPC, subnets, ECR, GitHub OIDC provider, ci-plan role, budget alert
  modules/environment/  database, secrets, ECS cluster, Express service, roles, schedule, alarms
  envs/staging/
  envs/production/
  tasks/                task definition templates for migrate and job
```

- **State:** S3 bucket with versioning, encryption and public access blocked; `use_lockfile = true` (DynamoDB locking is deprecated). One state per root: `shared`, `staging`, `production`.
- **Separation:** one folder per environment calling the same module, with its own state and variables. No workspaces.
- **Apply:** an admin applies from their machine from a saved plan, staging first. CI only plans, so no pipeline role can change infrastructure.
- **Image ownership:** the release workflow changes the service image; Terraform ignores it (`ignore_changes` on `primary_container[0].image`).
- **Job task definitions:** owned by the release workflow, rendered from `infra/tasks/` using Terraform outputs. The schedule names the `job` family without a revision, so it runs the latest.
- **Express service:** `aws_ecs_express_gateway_service` with `health_check_path = "/api/health"`, `cpu_architecture = "ARM64"`, both public subnets and explicit min and max task counts (the default maximum is 20). Add `depends_on` for its IAM policy attachments, or deletion can stick in `DRAINING`.

```hcl
terraform {
  backend "s3" {
    bucket       = "<state-bucket>"
    key          = "production/terraform.tfstate"
    region       = "ap-south-1"
    encrypt      = true
    use_lockfile = true
  }
}
```

### First-time setup

| Step | Action | Task |
|---|---|---|
| 1 | Create the account; secure root with MFA; set up IAM Identity Center | T-07 |
| 2 | Verify the sending domain in SES (DKIM records); request production access | T-07 |
| 3 | Apply `bootstrap`, then `shared` | T-08 |
| 4 | Build and push a first image by hand | T-08 |
| 5 | Apply `staging`. Copy the service address from the output into `app_url` and apply again (sign-in and the `Origin` check need it) | T-08 |
| 6 | Run the one-off tasks: create the app database user, migrate, seed the first admin | T-08, T-09 |
| 7 | Set the GitHub branch and environment rules, then the workflows; repeat steps 5 and 6 for `production` | T-09 |
| 8 | Add alarms and confirm the alert email subscription | T-10 |

## Deployment

- **Strategy:** canary, fixed by Express Mode. It shifts a small share of traffic first and rolls back automatically on its 5xx alarm.
- **Migrations:** run before the new code, forward only. Old and new code run side by side during a canary, so each migration must work with the previous release: add first, remove in a later release.

**Rollback**

| Situation | Steps |
|---|---|
| Deployment still in progress | `aws ecs list-service-deployments`, then `aws ecs stop-service-deployment --service-deployment-arn <arn> --stop-type ROLLBACK` |
| Bad release already live | Run the release workflow with the previous good SHA. It skips migrations when rolling back |
| Bad schema change | Fix forward with a new migration |
| Data damaged or lost | Restore, see Backup and recovery |

## Secrets and access

| Secret (per environment) | Read by |
|---|---|
| Database owner URL | `migrate` task only (migrations and creating the app user) |
| Database app-user URL (read and write rows, no schema changes) | App, job and the create-user run |
| Better Auth secret | App and job |

- Stored in Secrets Manager and injected as environment variables. A changed secret takes effect on the next deployment.
- Terraform sets passwords and secrets with write-only arguments, so they never enter state. Rotate by raising the version number, applying and redeploying; for the app user, rerun the create-user task before redeploying. RDS-managed rotation is left off because running tasks would keep the old password.
- Plain settings (app address, team time zone, sender address, allow list) are ordinary environment variables.
- Separate task and execution roles per environment. The app's task role may only send from the verified SES identity.
- The first-admin seed emails an invite in staging and production, so its task role may also send from that identity, and it needs the app address and sender settings.
- People sign in to AWS through IAM Identity Center with MFA; no IAM users or access keys. One or two admins.
- Sign-in rate limiting must take the client address from the entry the load balancer adds to `X-Forwarded-For`.

## Monitoring

Logs go to CloudWatch as structured JSON, kept 30 days in production and 7 in staging. Alarms are on production only and email the app's maintainers through SNS.

| Alarm | Threshold | First action |
|---|---|---|
| App unreachable (Route 53 health check on `/api/health`; its alarm and SNS topic live in `us-east-1`) | Failing for 3 minutes | Check the service events and latest deployment |
| Server errors (log metric) | More than 5 in 5 minutes | Read the errors by request ID; roll back if a release caused them |
| Slow requests (log metric) | p95 above 2 s for 10 minutes | Check database load and task CPU |
| Task CPU or memory | Above 80% for 10 minutes | Raise the task size |
| Database CPU | Above 80% for 15 minutes | Check queries; consider `db.t4g.small` |
| Database free storage | Below 4 GB | Check growth; raise the autoscaling limit |
| Database connections | Above 60 | Check the pool (cap it at 10 per task) |
| Scheduled job | No successful run for 15 minutes | Read the job log |
| Unsent email (log metric from the job) | Any older than 15 minutes, 3 runs in a row | Check SES status and limits |
| SES reputation | Bounce above 5% or complaints above 0.1% | Stop and check recipient addresses |
| AWS spend | $80 actual, $100 forecast | Check Cost Explorer |

`/api/health` does not query the database, so a short database fault does not restart healthy tasks.

## Backup and recovery

No NFR sets recovery targets. These are the defaults.

| Item | Value |
|---|---|
| Method | RDS automated backups with point-in-time recovery; 35 days in production (the maximum) |
| Possible data loss | About 5 minutes (transaction logs are uploaded every 5 minutes) |
| Time to restore | Not measured; record it in the drill (T-11) |
| Deletion safety | Deletion protection on; a final snapshot is required on delete |
| Other region | No copy |

**Restore:** restore to a new instance at the chosen time, check the data, update the database secrets to the new address, redeploy, then import the new instance into Terraform state and keep the old one until confirmed.

Records stay in the live database indefinitely (NFR-08). Damage noticed after 35 days cannot be restored.

## Cost

Estimate per month (730 hours), on-demand Mumbai prices from the AWS price list, **before tax**.

| Item | Basis | USD |
|---|---|---|
| Load balancer, shared | $0.0239/h, light traffic, 2 public IPs | 26 |
| Production database | `db.t4g.micro` $0.021/h + 20 GB at $0.131 | 18 |
| Production app | 0.5 vCPU, 1 GB ARM64, 1 task + public IP | 14 |
| Production scheduled job | About 90 s every 5 minutes | 3 |
| Staging database | As production | 18 |
| Staging app | 0.25 vCPU, 0.5 GB + public IP | 9 |
| Secrets, logs, alarms, health check, images, email | Low volume; approximate | 8 |
| **Total** | | **about 96** |

- There is only about $4 of headroom. Tax, if AWS charges it on this account, takes the total over $100.
- This is AWS only. The GitHub Team plan is billed separately, per user.
- To save up to $15, stop the staging database when unused (RDS restarts it after 7 days).
- A second always-on production task adds about $14; a standby database zone adds about $18.

## NFR coverage

| NFR | Met by |
|---|---|
| NFR-01 | Polling needs no extra infrastructure; about 3 requests a second at 30 users |
| NFR-02 | Mumbai region, sizes above, load test (T-12) |
| NFR-04 | Private databases; app-level session checks |
| NFR-05 | HTTPS only at the load balancer; TLS to the database; encrypted storage; secrets in Secrets Manager |
| NFR-07 | Dedicated account with its own network, database and sign-in |
| NFR-08 | Backups, deletion protection, no delete jobs |

NFR-03 and NFR-06 are met in the app.

## Risks and open questions

| Risk | Effect | Response |
|---|---|---|
| One production task and one database zone | A task or zone failure causes an outage | Accepted for the budget; no availability target |
| Staging shares the load balancer and VPC | A change to shared parts can affect production | Change `shared` rarely; review its plan |
| Production systems also run in `ap-south-1` | A regional outage hits both (ADR-04) | Confirm where they run |
| Express Mode is fairly new | Some behaviour may differ from this plan | Prove the points below during T-08 |

**To prove during T-08**
1. Supplying your own task security group keeps the load balancer's access to tasks.
2. Terraform can change other service settings without reverting the image.
3. The schedule accepts a task definition family without a revision.
4. The service address stays the same across updates.

| # | Open question | Default until answered |
|---|---|---|
| 1 | Which domain sends email? (needed for T-07) | None; blocks real email |
| 2 | Who receives alarms and maintains the app? | The building team |
| 3 | Does the $100 include tax? | No |
| 4 | Is about 5 minutes of data loss acceptable, and is a second-region copy needed? | Yes; no copy |
| 5 | Any data residency rule? | Data stays in Mumbai |
| 6 | Which GitHub organisation, and is the Team plan approved? | Team plan; no production deploy role until it is in place |
