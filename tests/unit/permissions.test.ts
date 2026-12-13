import { describe, expect, it } from "vitest";
import {
  APP_ROLES,
  DASHBOARD_NAV,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  can,
  canEvery,
  canSome,
  highestRole,
  isAppRole,
  isPermission,
  parseRoles,
  permissionsForRoles,
  requiredPermissionForPath,
  roleLabel,
  visibleNavFor,
  groupedNavFor,
  type AppRole,
} from "@/lib/auth/permissions";

describe("role parsing", () => {
  it("accepts only the database app_role values", () => {
    expect(isAppRole("admin")).toBe(true);
    expect(isAppRole("catalog_manager")).toBe(true);
    expect(isAppRole("superuser")).toBe(false);
    expect(isAppRole(null)).toBe(false);
  });

  it("drops unknown roles and de-duplicates", () => {
    expect(parseRoles(["viewer", "root", "viewer", 7, null])).toEqual(["viewer"]);
  });

  it("orders roles from most to least privileged", () => {
    expect(parseRoles(["viewer", "admin", "support"])).toEqual([
      "admin",
      "support",
      "viewer",
    ]);
  });

  it("returns an empty list for an account with no roles", () => {
    expect(parseRoles([])).toEqual([]);
    expect(permissionsForRoles([])).toEqual([]);
  });
});

describe("permission matrix", () => {
  it("gives admin every permission", () => {
    expect(permissionsForRoles(["admin"])).toEqual([...PERMISSIONS]);
  });

  it("lets every role open the dashboard shell", () => {
    for (const role of APP_ROLES) {
      expect(can([role], "dashboard:view")).toBe(true);
    }
  });

  it("keeps access management admin-only", () => {
    expect(can(["admin"], "access:write")).toBe(true);
    for (const role of APP_ROLES.filter((r) => r !== "admin")) {
      expect(can([role], "access:read")).toBe(false);
      expect(can([role], "access:write")).toBe(false);
      expect(can([role], "audit:read")).toBe(false);
    }
  });

  it("gives catalog_manager write access to catalog and inventory only", () => {
    const roles: AppRole[] = ["catalog_manager"];
    expect(canEvery(roles, ["catalog:write", "inventory:write", "coupons:write"])).toBe(true);
    expect(can(roles, "orders:write")).toBe(false);
    expect(can(roles, "conversations:read")).toBe(false);
  });

  it("gives support order and conversation write access but no catalog writes", () => {
    const roles: AppRole[] = ["support"];
    expect(canEvery(roles, ["orders:write", "conversations:write"])).toBe(true);
    expect(can(roles, "catalog:write")).toBe(false);
    expect(can(roles, "inventory:write")).toBe(false);
  });

  it("never grants a write permission to viewer", () => {
    const writes = PERMISSIONS.filter((permission) => permission.endsWith(":write"));
    for (const permission of writes) {
      expect(can(["viewer"], permission)).toBe(false);
    }
    expect(canSome(["viewer"], writes)).toBe(false);
  });

  it("unions permissions across multiple roles", () => {
    expect(can(["viewer", "support"], "conversations:write")).toBe(true);
    expect(can(["viewer"], "conversations:write")).toBe(false);
  });

  it("references only declared permissions", () => {
    for (const role of APP_ROLES) {
      for (const permission of ROLE_PERMISSIONS[role]) {
        expect(isPermission(permission)).toBe(true);
      }
    }
  });

  it("implies read access wherever write access is granted", () => {
    for (const role of APP_ROLES) {
      for (const permission of ROLE_PERMISSIONS[role]) {
        if (!permission.endsWith(":write")) continue;
        const read = permission.replace(":write", ":read");
        if (!isPermission(read)) continue;
        expect(can([role], read)).toBe(true);
      }
    }
  });
});

describe("role labels", () => {
  it("uses the most privileged role for the label", () => {
    expect(highestRole(["viewer", "admin"])).toBe("admin");
    expect(roleLabel(["support", "viewer"])).toBe("Soporte");
  });

  it("marks an account with no roles as having no access", () => {
    expect(highestRole([])).toBeNull();
    expect(roleLabel([])).toBe("Sin acceso");
  });
});

describe("route requirements", () => {
  it("maps each dashboard section to its permission", () => {
    expect(requiredPermissionForPath("/dashboard")).toBe("dashboard:view");
    expect(requiredPermissionForPath("/dashboard/")).toBe("dashboard:view");
    expect(requiredPermissionForPath("/dashboard/catalog")).toBe("inventory:read");
    expect(requiredPermissionForPath("/dashboard/inventory")).toBe("inventory:read");
    expect(requiredPermissionForPath("/dashboard/orders")).toBe("orders:read");
    expect(requiredPermissionForPath("/dashboard/conversations")).toBe(
      "conversations:read"
    );
    expect(
      requiredPermissionForPath(
        "/dashboard/conversations/3f1c0a6e-9b2d-4c11-8a77-0c1d2e3f4a5b"
      )
    ).toBe("conversations:read");
    expect(requiredPermissionForPath("/dashboard/access")).toBe("access:read");
    expect(requiredPermissionForPath("/dashboard/coupons")).toBe("coupons:read");
    expect(requiredPermissionForPath("/dashboard/coupons/nuevo")).toBe(
      "coupons:read"
    );
    expect(requiredPermissionForPath("/dashboard/coupons/VERANO10")).toBe(
      "coupons:read"
    );
  });

  it("inherits the section requirement on nested paths", () => {
    expect(requiredPermissionForPath("/dashboard/catalog/some-slug")).toBe(
      "inventory:read"
    );
  });

  it("ignores routes outside the admin surface", () => {
    expect(requiredPermissionForPath("/")).toBeNull();
    expect(requiredPermissionForPath("/catalog")).toBeNull();
    expect(requiredPermissionForPath("/dashboards-public")).toBeNull();
  });

  it("keeps navigation and route requirements in sync", () => {
    for (const item of DASHBOARD_NAV) {
      expect(requiredPermissionForPath(item.href)).toBe(item.permission);
    }
  });
});

describe("navigation filtering", () => {
  it("shows every section to admin", () => {
    expect(visibleNavFor(["admin"])).toHaveLength(DASHBOARD_NAV.length);
  });

  it("hides sections a role cannot open", () => {
    const hrefs = visibleNavFor(["catalog_manager"]).map((item) => item.href);
    expect(hrefs).toContain("/dashboard/inventory");
    expect(hrefs).toContain("/dashboard/coupons");
    expect(hrefs).not.toContain("/dashboard/access");
    expect(hrefs).not.toContain("/dashboard/conversations");
  });

  it("shows nothing to an account with no roles", () => {
    expect(visibleNavFor([])).toEqual([]);
  });

  it("groups navigation into operate, follow-up and system", () => {
    const grouped = groupedNavFor(visibleNavFor(["admin"]));
    expect(grouped.map((group) => group.id)).toEqual([
      "operar",
      "seguimiento",
      "sistema",
    ]);
    expect(grouped.every((group) => group.items.length > 0)).toBe(true);
    expect(DASHBOARD_NAV.every((item) => Boolean(item.group))).toBe(true);
  });
});
