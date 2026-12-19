"use client";
import { createContext, useContext } from "react";
export const WorkspaceOrganization = createContext({
  id: "",
  name: "",
  logoUrl: null as string | null,
});
export const useWorkspaceOrganization = () => useContext(WorkspaceOrganization);
export const WorkspacePreferences = createContext({
  theme: "dark",
  motion: "full",
  collapsed: false,
});
export const useWorkspacePreferences = () => useContext(WorkspacePreferences);
export function saveWorkspacePreference(
  key: "theme" | "motion" | "collapsed",
  value: string,
) {
  document.cookie = `eventra-workspace-${key}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
  window.dispatchEvent(
    new CustomEvent("eventra-workspace-preference", {
      detail: { [key]: key === "collapsed" ? value === "true" : value },
    }),
  );
}
export type NoticeKind = "success" | "error" | "info";
export function workspaceNotice(message: string, kind: NoticeKind = "success") {
  window.dispatchEvent(
    new CustomEvent("eventra-workspace-notice", { detail: { message, kind } }),
  );
}
