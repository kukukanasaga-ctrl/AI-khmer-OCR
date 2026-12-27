import { lazy, Suspense, useState, type ReactNode } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "../store";

/*
 * Overlays that are not part of the first paint. Each one is split into its own chunk, fetched
 * the first time it opens, and then stays mounted, so internal state such as a half-typed form
 * survives closing and re-opening.
 *
 * The documents list and pinned messages used to live here as a modal and a drawer. They are
 * tabs of the dock now, so they render inline and need no overlay of their own.
 */
const AuthModal = lazy(() => import("../features/auth/AuthModal"));

/** Renders nothing until `open` first becomes true, then keeps `children` mounted for good. */
function MountOnceOpened({ open, children }: { open: boolean; children: ReactNode }) {
  const [hasOpened, setHasOpened] = useState(open);
  if (open && !hasOpened) setHasOpened(true);
  if (!hasOpened) return null;
  return <Suspense fallback={null}>{children}</Suspense>;
}

export function LazyAuthModal() {
  const open = useSelector((s: RootState) => s.auth.authModalOpen);
  return (
    <MountOnceOpened open={open}>
      <AuthModal />
    </MountOnceOpened>
  );
}
