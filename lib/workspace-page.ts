import { cache } from "react";
import type { Store } from "./store/types";
import { loadWorkspace } from "./workspace";

/**
 * One workspace read per page render (Dec 8): the dashboard layout and the page both need the workspace, and each
 * read is a database round trip. React's cache() shares the first read within one server render (route handlers and
 * writes still use loadWorkspace directly, so nothing stale is ever saved).
 */
export const loadWorkspaceForPage = cache((store: Store, token: string) => loadWorkspace(store, token));
