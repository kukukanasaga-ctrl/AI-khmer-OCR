import { createContext, useContext } from "react";

/**
 * Lets page headers offer a sidebar toggle, so navigation stays reachable when the sidebar is
 * collapsed or hidden on mobile.
 */
export interface SidebarControl {
  collapsed: boolean;
  /** Opens the drawer on mobile; expands/collapses the sidebar on desktop. */
  toggle: () => void;
}

export const SidebarControlContext = createContext<SidebarControl | null>(null);

export const useSidebarControl = () => useContext(SidebarControlContext);
