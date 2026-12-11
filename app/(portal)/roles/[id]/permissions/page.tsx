"use client";

import { useEffect, useState, useTransition, useMemo, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, ShieldCheck, Check, Search, ChevronDown, X } from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth-context";
import { getRolePermissionsAction, updateRolePermissionsAction } from "@/features/roles/action";
import { getAllDivisionsAction } from "@/features/cities/action";
import type { RolePermissionsData, PermissionItem, UpdateRolePermissionsPayload } from "@/features/roles/types";

const MANDATORY_PROFILE_PERMISSIONS = new Set([
  "users.profile.read",
  "users.profile.update",
]);

function isMandatoryProfilePermission(p: PermissionItem): boolean {
  return MANDATORY_PROFILE_PERMISSIONS.has(p.permissionKey);
}

function isHiddenSystemPermission(p: PermissionItem): boolean {
  return (
    p.permissionKey.trim().toLowerCase() === "system.all" ||
    p.displayName.trim().toLowerCase() === "system full access"
  );
}

function getPermissionScopes(p: PermissionItem): string[] {
  const rawScopes =
    typeof p.supportedScopes === "string" && p.supportedScopes.trim().length > 0
      ? p.supportedScopes.split(",")
      : [];

  const unique: string[] = [];
  for (const s of rawScopes) {
    const cleaned = String(s ?? "").trim();
    if (cleaned && !unique.includes(cleaned)) {
      unique.push(cleaned);
    }
  }
  return unique;
}

function isDivisionScope(scope?: string | null): boolean {
  return String(scope ?? "").trim().toUpperCase() === "DIVISION";
}

function buildInitialPermissionMaps(data: RolePermissionsData) {
  const assignedMap: Record<number, boolean> = {};
  const scopeMap: Record<number, string> = {};
  const divMap: Record<number, string[]> = {};

  Object.values(data.permissions || {}).forEach((list) => {
    list.forEach((p) => {
      assignedMap[p.permissionId] = isMandatoryProfilePermission(p)
        ? true
        : Boolean(p.assigned);
      const scopes = getPermissionScopes(p);
      const assignedScope = p.assignedScope?.trim() || "";
      const initialScope =
        assignedScope && (scopes.length === 0 || scopes.includes(assignedScope))
          ? assignedScope
          : scopes[0] ?? "";
      scopeMap[p.permissionId] = initialScope;
      divMap[p.permissionId] =
        isDivisionScope(initialScope) && Array.isArray(p.assignedDivisions)
          ? p.assignedDivisions
          : [];
    });
  });

  return { assignedMap, scopeMap, divMap };
}

function DivisionMultiSelect({
  divisions,
  selected,
  onChange,
  disabled,
  hasError,
  open,
  onOpenChange,
}: {
  divisions: string[];
  selected: string[];
  onChange: (vals: string[]) => void;
  disabled?: boolean;
  hasError?: boolean;
  open: boolean;
  onOpenChange: (nextOpen: boolean) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onOpenChange(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open, onOpenChange]);

  const setDivisionChecked = (div: string, checked: boolean) => {
    if (disabled) return;
    if (checked) {
      if (!selected.includes(div)) {
        onChange([...selected, div]);
      }
    } else {
      onChange(selected.filter((item) => item !== div));
    }
  };

  const displayText =
    selected.length === 0
      ? "Select Divisions"
      : selected.length === 1
      ? selected[0]
      : `${selected.length} selected`;

  return (
    <div
      ref={containerRef}
      className={`relative ${open ? "z-[999]" : ""}`}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => onOpenChange(!open)}
        className={`flex h-7 min-w-[130px] max-w-[200px] items-center justify-between gap-1.5 rounded border px-2 text-[11px] font-medium shadow-xs focus:outline-none focus:ring-1 disabled:opacity-50 disabled:cursor-not-allowed ${
          hasError
            ? "border-rose-400 bg-rose-50/50 text-rose-800 focus:border-rose-500 focus:ring-rose-500"
            : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 focus:border-blue-500 focus:ring-blue-500"
        }`}
      >
        <span className="truncate text-left">{displayText}</span>
        <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
      </button>

      {open && !disabled && (
        <div className="absolute right-0 z-[999] mt-1 max-h-56 w-52 overflow-auto rounded-md border border-slate-200 bg-white p-1.5 shadow-xl ring-1 ring-black/5">
          <div className="mb-1 flex items-center justify-between border-b border-slate-100 pb-1 px-1">
            <span className="text-[10px] font-semibold uppercase text-slate-400">
              Divisions
            </span>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[10px] text-blue-600 hover:underline"
              >
                Clear
              </button>
            )}
          </div>
          {divisions.length === 0 ? (
            <p className="px-2 py-1.5 text-[11px] text-slate-400 italic">
              No divisions available
            </p>
          ) : (
            divisions.map((div) => {
              const isChecked = selected.includes(div);
              return (
                <label
                  key={div}
                  className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-[11px] text-slate-700 hover:bg-slate-50 select-none"
                >
                  <Checkbox
                    checked={isChecked}
                    onCheckedChange={(checked) => setDivisionChecked(div, checked === true)}
                    className="h-3.5 w-3.5 rounded border-slate-300 after:inset-0 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                  />
                  <span className="truncate">{div}</span>
                </label>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export default function RolePermissionsPage() {
  const params = useParams();
  const router = useRouter();
  const roleId = params.id as string;

  const { success, error: toastError } = useToast();
  const { can } = useAuth();

  // Strictly require permissions.update to edit, toggle checkboxes, or save permissions
  const canUpdatePermissions = can("permissions.update");

  const [loading, setLoading] = useState(true);
  const [roleData, setRoleData] = useState<RolePermissionsData | null>(null);
  const [permissionStates, setPermissionStates] = useState<Record<number, boolean>>({});
  const [permissionScopes, setPermissionScopes] = useState<Record<number, string>>({});
  const [permissionDivisions, setPermissionDivisions] = useState<Record<number, string[]>>({});
  const [divisionList, setDivisionList] = useState<string[]>([]);
  const [validationErrors, setValidationErrors] = useState<Record<number, string>>({});
  const [openDivisionPermId, setOpenDivisionPermId] = useState<number | null>(null);
  const [searchFilter, setSearchFilter] = useState("");
  const [isSaving, startSaving] = useTransition();

  useEffect(() => {
    let mounted = true;

    async function loadData() {
      setLoading(true);
      const [res, divRes] = await Promise.all([
        getRolePermissionsAction(roleId),
        getAllDivisionsAction(),
      ]);
      if (!mounted) return;

      if (divRes.success && Array.isArray(divRes.data)) {
        setDivisionList(divRes.data);
      }

      if (res.success && res.data) {
        setRoleData(res.data);
        const { assignedMap, scopeMap, divMap } = buildInitialPermissionMaps(res.data);
        setPermissionStates(assignedMap);
        setPermissionScopes(scopeMap);
        setPermissionDivisions(divMap);
      } else {
        toastError(res.error || "Failed to load role permissions");
      }
      setLoading(false);
    }

    if (roleId) {
      loadData();
    }

    return () => {
      mounted = false;
    };
  }, [roleId]);

  const isMandatoryPermissionId = (permissionId: number): boolean => {
    for (const list of Object.values(roleData?.permissions || {})) {
      const found = list.find((p) => p.permissionId === permissionId);
      if (found) return isMandatoryProfilePermission(found);
    }
    return false;
  };

  const togglePermission = (permissionId: number) => {
    if (!canUpdatePermissions) return;
    if (isMandatoryPermissionId(permissionId)) return;
    const nextAssigned = !permissionStates[permissionId];
    setPermissionStates((prev) => ({
      ...prev,
      [permissionId]: nextAssigned,
    }));
    if (!nextAssigned) {
      setOpenDivisionPermId((prev) => (prev === permissionId ? null : prev));
      setValidationErrors((prev) => {
        if (!(permissionId in prev)) return prev;
        const next = { ...prev };
        delete next[permissionId];
        return next;
      });
    }
  };

  const handleScopeChange = (permissionId: number, scope: string) => {
    if (!canUpdatePermissions) return;
    setPermissionScopes((prev) => ({
      ...prev,
      [permissionId]: scope,
    }));

    if (!isDivisionScope(scope)) {
      setOpenDivisionPermId((prev) => (prev === permissionId ? null : prev));
      setPermissionDivisions((prev) => ({
        ...prev,
        [permissionId]: [],
      }));
      setValidationErrors((prev) => {
        if (!(permissionId in prev)) return prev;
        const next = { ...prev };
        delete next[permissionId];
        return next;
      });
    }
  };

  const handleDivisionsChange = (permissionId: number, divisions: string[]) => {
    if (!canUpdatePermissions) return;
    setPermissionDivisions((prev) => ({
      ...prev,
      [permissionId]: divisions,
    }));
    if (divisions.length > 0) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[permissionId];
        return next;
      });
    }
  };

  const toggleCategory = (categoryPermissions: PermissionItem[], assignAll: boolean) => {
    if (!canUpdatePermissions) return;
    setPermissionStates((prev) => {
      const next = { ...prev };
      categoryPermissions.forEach((p) => {
        next[p.permissionId] = isMandatoryProfilePermission(p) ? true : assignAll;
      });
      return next;
    });
    if (!assignAll) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        categoryPermissions.forEach((p) => {
          delete next[p.permissionId];
        });
        return next;
      });
    }
  };

  // Filter modules based on search (always hiding System Full Access)
  const filteredModules = useMemo(() => {
    if (!roleData?.permissions) return {};
    const filter = searchFilter.trim().toLowerCase();

    const result: Record<string, PermissionItem[]> = {};
    for (const [moduleName, perms] of Object.entries(roleData.permissions)) {
      const visiblePerms = perms.filter((p) => !isHiddenSystemPermission(p));
      const matching = filter
        ? visiblePerms.filter(
            (p) =>
              p.displayName.toLowerCase().includes(filter) ||
              p.permissionKey.toLowerCase().includes(filter) ||
              p.description.toLowerCase().includes(filter) ||
              moduleName.toLowerCase().includes(filter)
          )
        : visiblePerms;
      if (matching.length > 0) {
        result[moduleName] = matching;
      }
    }
    return result;
  }, [roleData, searchFilter]);

  const totalAssigned = useMemo(() => {
    let count = 0;
    Object.values(roleData?.permissions || {}).forEach((list) => {
      list.forEach((p) => {
        if (!isHiddenSystemPermission(p) && permissionStates[p.permissionId]) {
          count += 1;
        }
      });
    });
    return count;
  }, [roleData, permissionStates]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    // Helper to find permission object by ID
    const findPerm = (permId: number) => {
      for (const list of Object.values(roleData?.permissions || {})) {
        const found = list.find((p) => p.permissionId === permId);
        if (found) return found;
      }
      return null;
    };

    // Validation: Check if any assigned permission with selected DIVISION scope has 0 divisions selected
    const errors: Record<number, string> = {};
    const missingDivPermNames: string[] = [];

    const getChosenScope = (perm: PermissionItem | null, permId: number) => {
      const scopes = perm ? getPermissionScopes(perm) : [];
      return permissionScopes[permId] || scopes[0] || "";
    };

    Object.entries(permissionStates).forEach(([permIdStr, isAssigned]) => {
      if (isAssigned) {
        const permId = Number(permIdStr);
        const perm = findPerm(permId);
        const selectedScope = getChosenScope(perm, permId);

        if (isDivisionScope(selectedScope)) {
          const selectedDivs = permissionDivisions[permId] || [];
          if (selectedDivs.length === 0) {
            errors[permId] = "At least one division must be selected.";
            missingDivPermNames.push(perm?.displayName || `Permission #${permId}`);
          }
        }
      }
    });

    if (missingDivPermNames.length > 0) {
      setValidationErrors(errors);
      toastError(
        `Please select at least one division for: ${missingDivPermNames.slice(0, 3).join(", ")}${
          missingDivPermNames.length > 3 ? ` and ${missingDivPermNames.length - 3} more` : ""
        }`
      );
      return;
    }

    setValidationErrors({});

    startSaving(async () => {
      // Build selected permissions array for PUT /api/v1/permissions/roles/:roleId
      const selectedPayload: UpdateRolePermissionsPayload["permissions"] = [];
      const includedPermIds = new Set<number>();

      Object.entries(permissionStates).forEach(([permIdStr, isAssigned]) => {
        const permId = Number(permIdStr);
        const perm = findPerm(permId);
        const isMandatory = perm ? isMandatoryProfilePermission(perm) : false;

        if (isAssigned || isMandatory) {
          includedPermIds.add(permId);
          const chosenScope = getChosenScope(perm, permId);

          if (isDivisionScope(chosenScope)) {
            selectedPayload.push({
              permissionId: permId,
              scope: chosenScope,
              divisions: permissionDivisions[permId] || [],
            });
          } else {
            selectedPayload.push({
              permissionId: permId,
              ...(chosenScope ? { scope: chosenScope } : {}),
            });
          }
        }
      });

      // Ensure mandatory profile permissions are always included even if missing from permissionStates
      Object.values(roleData?.permissions || {}).forEach((list) => {
        list.forEach((perm) => {
          if (
            isMandatoryProfilePermission(perm) &&
            !includedPermIds.has(perm.permissionId)
          ) {
            includedPermIds.add(perm.permissionId);
            const chosenScope = getChosenScope(perm, perm.permissionId);
            selectedPayload.push({
              permissionId: perm.permissionId,
              ...(chosenScope ? { scope: chosenScope } : {}),
            });
          }
        });
      });

      const res = await updateRolePermissionsAction(roleId, {
        permissions: selectedPayload,
      });

      if (res.success && res.data) {
        success(res.message || "Role permissions updated successfully");
        setRoleData(res.data);
        const { assignedMap, scopeMap, divMap } = buildInitialPermissionMaps(res.data);
        setPermissionStates(assignedMap);
        setPermissionScopes(scopeMap);
        setPermissionDivisions(divMap);
        setValidationErrors({});
      } else {
        toastError(res.error || "Failed to update role permissions");
      }
    });
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 pb-12">
      <PageHeader
        title="Manage Role Permissions"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Roles", href: "/roles" },
          { label: roleData?.roleName || "Role Permissions" },
        ]}
      />

      <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b px-6 py-4 bg-white flex flex-row items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              Role Permissions: {roleData?.roleName}
            </CardTitle>
            <p className="text-xs text-slate-500 font-mono">
              Code: <span className="font-semibold text-slate-700">{roleData?.roleCode}</span> • Assigned:{" "}
              <span className="font-semibold text-blue-600">{totalAssigned}</span> permissions
            </p>
          </div>
          <Button variant="ghost" size="sm" asChild className="gap-1.5 text-slate-600">
            <Link href="/roles">
              <ArrowLeft className="h-4 w-4" />
              Back to Roles List
            </Link>
          </Button>
        </CardHeader>

        <CardContent className="p-6">
          <form onSubmit={handleSave} className="space-y-6 max-w-4xl mx-auto">
            {/* Search and Quick Filters */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input
                  placeholder="Filter permissions..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="h-8 pl-8 text-xs bg-white"
                />
              </div>
              {canUpdatePermissions && (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPermissionStates((prev) => {
                        const next: Record<number, boolean> = {};
                        Object.values(roleData?.permissions || {}).forEach((list) => {
                          list.forEach((p) => {
                            next[p.permissionId] = isHiddenSystemPermission(p)
                              ? Boolean(prev[p.permissionId])
                              : true;
                          });
                        });
                        return next;
                      });
                    }}
                    className="h-8 text-xs"
                  >
                    Select All
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setPermissionStates((prev) => {
                        const next: Record<number, boolean> = {};
                        Object.values(roleData?.permissions || {}).forEach((list) => {
                          list.forEach((p) => {
                            if (isHiddenSystemPermission(p)) {
                              next[p.permissionId] = Boolean(prev[p.permissionId]);
                            } else if (isMandatoryProfilePermission(p)) {
                              next[p.permissionId] = true;
                            }
                          });
                        });
                        return next;
                      });
                    }}
                    className="h-8 text-xs"
                  >
                    Deselect All
                  </Button>
                </div>
              )}
            </div>

            {/* Modules and Permissions listing */}
            <div className="space-y-4">
              {Object.keys(filteredModules).length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No permissions matching &quot;{searchFilter}&quot;
                </div>
              ) : (
                Object.entries(filteredModules).map(([moduleName, perms]) => {
                  const allCategoryAssigned = perms.every(
                    (p) => permissionStates[p.permissionId]
                  );
                  const someCategoryAssigned = perms.some(
                    (p) => permissionStates[p.permissionId]
                  );

                  const hasOpenDivisionDropdown = perms.some(
                    (p) => openDivisionPermId === p.permissionId
                  );

                  return (
                    <div
                      key={moduleName}
                      className={`relative overflow-visible rounded-lg border border-slate-200 bg-white shadow-xs ${
                        hasOpenDivisionDropdown ? "z-[60]" : "focus-within:z-50 hover:z-40"
                      }`}
                    >
                      {/* Module Header */}
                      <div className="flex items-center justify-between bg-slate-100/70 px-4 py-2.5 border-b border-slate-200">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-800 tracking-wide uppercase">
                            {moduleName.replace(/_/g, " ")}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            ({perms.filter((p) => permissionStates[p.permissionId]).length}/{perms.length})
                          </span>
                        </div>
                        {canUpdatePermissions && (
                          <button
                            type="button"
                            onClick={() => toggleCategory(perms, !allCategoryAssigned)}
                            className="text-[11px] font-semibold text-blue-600 hover:text-blue-800"
                          >
                            {allCategoryAssigned ? "Deselect Group" : "Select Group"}
                          </button>
                        )}
                      </div>

                      {/* Permission Rows */}
                      <div className="divide-y divide-slate-100">
                        {perms.map((p) => {
                          const isMandatory = isMandatoryProfilePermission(p);
                          const isAssigned = isMandatory || Boolean(permissionStates[p.permissionId]);
                          const inputId = `perm-${p.permissionId}`;
                          const availableScopeOptions = getPermissionScopes(p);
                          const showScopeSelector = availableScopeOptions.length > 1;
                          const selectedScope =
                            permissionScopes[p.permissionId] ||
                            availableScopeOptions[0] ||
                            "";
                          const showDivisionSelector = isDivisionScope(selectedScope);
                          const selectedDivs = permissionDivisions[p.permissionId] || [];
                          const hasDivError =
                            showDivisionSelector &&
                            isAssigned &&
                            Boolean(validationErrors[p.permissionId]);

                          const isDivisionDropdownOpen =
                            openDivisionPermId === p.permissionId;

                          return (
                            <div
                              key={p.permissionId}
                              onClick={() => {
                                if (canUpdatePermissions) togglePermission(p.permissionId);
                              }}
                              className={`relative flex items-start gap-3.5 px-4 py-3 transition-colors ${
                                isDivisionDropdownOpen
                                  ? "z-[60]"
                                  : showScopeSelector || showDivisionSelector
                                  ? "focus-within:z-50 hover:z-30"
                                  : ""
                              } ${
                                canUpdatePermissions ? "cursor-pointer hover:bg-slate-50/80" : ""
                              } ${
                                isAssigned ? "bg-blue-50/25" : ""
                              }`}
                            >
                              {/* Left Checkbox (only shown if canUpdatePermissions) */}
                              {canUpdatePermissions && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="flex items-center pt-0.5 shrink-0"
                                >
                                  <Checkbox
                                    id={inputId}
                                    checked={isAssigned}
                                    disabled={isMandatory}
                                    onCheckedChange={() => togglePermission(p.permissionId)}
                                    className="h-4 w-4 rounded border-slate-300 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                                  />
                                </div>
                              )}

                              {/* Permission Details */}
                              <div className="space-y-0.5 min-w-0 flex-1">
                                <label
                                  htmlFor={canUpdatePermissions ? inputId : undefined}
                                  className={`text-xs font-semibold text-slate-900 block ${
                                    canUpdatePermissions ? "cursor-pointer" : ""
                                  }`}
                                >
                                  {p.displayName}
                                </label>
                                <p className="text-[11px] text-slate-500 leading-snug">
                                  {p.description}
                                </p>
                              </div>

                              {/* Dynamic Scope Single-Select & Conditional Division Multi-Select */}
                              {(showScopeSelector || showDivisionSelector) && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="flex flex-col items-end gap-1 shrink-0 pt-0.5"
                                >
                                  <div className="flex items-center gap-2.5 flex-wrap justify-end">
                                    {showScopeSelector && (
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-[10px] uppercase font-semibold text-slate-400">
                                          Scope:
                                        </span>
                                        {canUpdatePermissions ? (
                                          <select
                                            value={selectedScope}
                                            onChange={(e) =>
                                              handleScopeChange(p.permissionId, e.target.value)
                                            }
                                            disabled={!isAssigned}
                                            className="h-7 rounded border border-slate-300 bg-white px-2 text-[11px] font-medium text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                          >
                                            {availableScopeOptions.map((sc) => (
                                              <option key={sc} value={sc}>
                                                {sc}
                                              </option>
                                            ))}
                                          </select>
                                        ) : (
                                          <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                            {selectedScope}
                                          </span>
                                        )}
                                      </div>
                                    )}

                                    {showDivisionSelector && (
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-[10px] uppercase font-semibold text-slate-400">
                                          Division:
                                        </span>
                                        {canUpdatePermissions ? (
                                          <DivisionMultiSelect
                                            divisions={divisionList}
                                            selected={selectedDivs}
                                            onChange={(vals) =>
                                              handleDivisionsChange(p.permissionId, vals)
                                            }
                                            disabled={!isAssigned}
                                            hasError={hasDivError}
                                            open={isDivisionDropdownOpen}
                                            onOpenChange={(nextOpen) =>
                                              setOpenDivisionPermId(
                                                nextOpen ? p.permissionId : null
                                              )
                                            }
                                          />
                                        ) : (
                                          <div className="flex flex-wrap gap-1 max-w-[200px]">
                                            {selectedDivs.length > 0 ? (
                                              selectedDivs.map((d) => (
                                                <span
                                                  key={d}
                                                  className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                                                >
                                                  {d}
                                                </span>
                                              ))
                                            ) : (
                                              <span className="text-[11px] text-slate-400 italic">
                                                None
                                              </span>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  {hasDivError && (
                                    <span className="text-[10px] font-medium text-rose-600">
                                      Select at least 1 division
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Action Buttons matching Add Account Form */}
            <div className="flex items-center justify-center gap-3 pt-6 border-t border-slate-100">
              {canUpdatePermissions && (
                <>
                  <Button
                    type="submit"
                    disabled={isSaving}
                    className="bg-blue-600 hover:bg-blue-700 text-white min-w-24 h-8 text-xs font-semibold uppercase"
                  >
                    {isSaving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                    SAVE
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    asChild
                    className="min-w-24 h-8 text-xs font-medium uppercase border-slate-300"
                  >
                    <Link href="/roles">CANCEL</Link>
                  </Button>
                </>
              )}
              {!canUpdatePermissions && (
                <Button
                  type="button"
                  variant="outline"
                  asChild
                  className="min-w-24 h-8 text-xs font-medium uppercase border-slate-300"
                >
                  <Link href="/roles">BACK</Link>
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

