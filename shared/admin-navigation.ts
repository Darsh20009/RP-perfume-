export interface AdminNavigationUser {
  role?: unknown;
  permissions?: unknown;
}

const ADMIN_ONLY_TABS = new Set(["ai-insights", "chatgpt", "health", "integrations"]);

const TAB_PERMISSIONS: Record<string, string[]> = {
  overview: ["reports.view"],
  orders: ["orders.view"],
  products: ["products.view"],
  categories: ["products.view"],
  inventory: ["settings.manage", "branch.inventory"],
  shifts: ["pos.access"],
  staff: ["staff.manage"],
  branches: ["settings.manage", "branch.manage"],
  shipping: ["settings.manage"],
  customers: ["customers.view"],
  reviews: ["settings.manage"],
  vendors: ["settings.manage"],
  coupons: ["settings.manage"],
  broadcast: ["settings.manage"],
  marketing: ["settings.manage"],
  pixels: ["settings.manage"],
  "flash-deals": ["settings.manage"],
  bundles: ["bundles.manage", "settings.manage"],
  returns: ["orders.view", "orders.refund"],
  "promo-strip": ["settings.manage"],
  stats: ["reports.view"],
  pages: ["settings.manage"],
  inbox: ["inbox.access"],
  email: ["settings.manage"],
  logs: ["staff.manage"],
  settings: ["settings.manage"],
};

const DEFAULT_TAB_ORDER = [
  "overview",
  "orders",
  "products",
  "customers",
  "shifts",
  "inbox",
  "settings",
];

function permissionSet(user: AdminNavigationUser | null | undefined): Set<string> {
  return new Set(Array.isArray(user?.permissions)
    ? user.permissions.filter((permission): permission is string => typeof permission === "string")
    : []);
}

export function canAccessAdminTab(user: AdminNavigationUser | null | undefined, tab: string): boolean {
  if (user?.role === "admin") return true;
  if (ADMIN_ONLY_TABS.has(tab)) return false;
  const required = TAB_PERMISSIONS[tab];
  if (!required) return false;
  const permissions = permissionSet(user);
  return required.some((permission) => permissions.has(permission));
}

export function firstAccessibleAdminTab(user: AdminNavigationUser | null | undefined): string | null {
  if (user?.role === "admin") return "overview";
  return DEFAULT_TAB_ORDER.find((tab) => canAccessAdminTab(user, tab)) ||
    Object.keys(TAB_PERMISSIONS).find((tab) => canAccessAdminTab(user, tab)) ||
    null;
}

export function canAccessAdminLink(user: AdminNavigationUser | null | undefined, url: string): boolean {
  if (url === "/") return true;
  if (url === "/pos") return canAccessAdminTab(user, "shifts");
  if (url === "/cash-report") return permissionSet(user).has("reports.view") || user?.role === "admin";
  return false;
}
