import Link from "next/link";
import { TextLink } from "@/components/text-link";
import { buttonVariants } from "@/components/ui/button";

export function LinkNoLongerWorks() {
  return (
    <>
      <h1 className="text-2xl font-semibold">This link no longer works</h1>
      <p>It has expired or was already used.</p>
      <Link href="/forgot-password" className={buttonVariants({ variant: "primary" })}>
        Request a new reset link
      </Link>
      <p>Were you invited? Ask your admin to resend the invite.</p>
      <TextLink href="/sign-in">Back to sign in</TextLink>
    </>
  );
}
