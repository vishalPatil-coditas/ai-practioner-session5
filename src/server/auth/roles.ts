import { forbidden } from "@/server/http/errors";

export type Role = "admin" | "member" | "viewer";

/** "member" includes admins. */
export function hasRole(user: { role: Role }, needed: "member" | "admin"): boolean {
  return user.role === "admin" || user.role === needed;
}

export function assertRole(user: { role: Role }, needed: "member" | "admin"): void {
  if (!hasRole(user, needed)) throw forbidden();
}

export function landingPath(role: Role): "/incidents" | "/status" {
  return role === "viewer" ? "/status" : "/incidents";
}
