import type { Role } from "@/server/auth/roles";

type NavItem = { href: string; label: string; adminOnly?: boolean };

const NAV_ITEMS: NavItem[] = [
  { href: "/incidents", label: "Incidents" },
  { href: "/status", label: "Status" },
  { href: "/follow-ups", label: "Follow-ups" },
  { href: "/users", label: "Users", adminOnly: true },
  { href: "/account", label: "Account" },
];

export function navItemsFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.adminOnly || role === "admin");
}
