import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PracticeBadge, SeverityBadge, StatusBadge } from "@/components/badges";
import { FollowUpsBlock } from "@/components/follow-ups/follow-ups-block";
import { FreshnessIndicator } from "@/components/live/freshness-indicator";
import { LiveProvider } from "@/components/live/live-provider";
import { TextLink } from "@/components/text-link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { hasRole } from "@/server/auth/roles";
import { requirePageUser } from "@/server/auth/session";
import { listActiveMembers } from "@/server/auth/users";
import { getPostmortem } from "@/server/postmortem/read";
import { PostmortemFacts } from "./facts";
import { PostmortemSections } from "./sections";

export const metadata: Metadata = { title: "Postmortem · Incident Response" };

export default async function PostmortemPage({ params }: PageProps<"/incidents/[id]/postmortem">) {
  const { id } = await params;
  const user = await requirePageUser({ returnTo: `/incidents/${id}/postmortem` });
  const postmortem = await getPostmortem(id);
  if (!postmortem) notFound();

  const { incident, sections, followUps } = postmortem;
  const { title, severity, status, isPractice, revision } = incident;
  // Members write here whether the incident is resolved or reopened.
  const member = hasRole(user, "member");
  return (
    <LiveProvider url={`/api/incidents/${id}/revision`} token={String(revision)}>
      <header className="grid gap-2 rounded-lg border border-border bg-card p-4">
        <TextLink href={`/incidents/${id}`}>Back to the incident</TextLink>
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={severity} />
          <StatusBadge status={status} />
          {isPractice && <PracticeBadge />}
        </div>
        <h1 className="text-2xl font-semibold wrap-anywhere">Postmortem: {title}</h1>
        {/* A plain link: `download` saves the file without leaving the page or its drafts. */}
        <a
          href={`/api/incidents/${id}/postmortem/export`}
          download
          className={cn(buttonVariants(), "justify-self-start")}
        >
          Export Markdown
        </a>
        <FreshnessIndicator />
      </header>
      <PostmortemFacts postmortem={postmortem} />
      <PostmortemSections incidentId={id} userId={user.id} sections={sections} canEdit={member} />
      <FollowUpsBlock
        incidentId={id}
        userId={user.id}
        followUps={followUps}
        members={member ? await listActiveMembers() : null}
      />
    </LiveProvider>
  );
}
