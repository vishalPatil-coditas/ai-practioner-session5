import { splitLinks } from "@/lib/links";

/** Text as typed, with its `http` and `https` addresses as links. */
export function LinkedText({ text }: { text: string }) {
  return splitLinks(text).map((part, index) =>
    part.href ? (
      <a
        key={index}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded text-primary underline outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring"
      >
        {part.text}
      </a>
    ) : (
      part.text
    ),
  );
}
