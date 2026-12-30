import { redirect } from "next/navigation";
import { landingPath } from "@/server/auth/roles";
import { getPageUser } from "@/server/auth/session";

export default async function RootPage() {
  const user = await getPageUser();
  redirect(user ? landingPath(user.role) : "/sign-in");
}
