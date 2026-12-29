import { TextLink } from "@/components/text-link";

export default function IncidentNotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Incident not found</h1>
      <TextLink href="/incidents">Back to incidents</TextLink>
    </>
  );
}
