"use client";

import { useParams } from "next/navigation";
import { TextLink } from "@/components/text-link";

export default function PostmortemNotFound() {
  const { id } = useParams<{ id: string }>();
  return (
    <>
      <h1 className="text-2xl font-semibold">No postmortem yet</h1>
      <p>It is created when the incident is resolved.</p>
      <TextLink href={`/incidents/${id}`}>Back to the incident</TextLink>
    </>
  );
}
