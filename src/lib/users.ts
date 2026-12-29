/** A user as shown to admins. Shared by the API and the Users screen. */
export type ManagedUser = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "member" | "viewer";
  state: "active" | "invited" | "invite_expired" | "deactivated";
};
