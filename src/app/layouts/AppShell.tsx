import { Settings } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { documentTitleFor, APP_ROUTES } from "@/app/router/routes";
import { Sidebar, SkipLink, TabBar, TopBar } from "@/components/layout";
import { LocationSearch, UseMyLocationButton } from "@/features/locations";
import { cn } from "@/lib/cn";

const MAIN_ID = "main";

/** Phones only: Settings is not in the tab bar, so the top bar links to it. */
function SettingsLink({ active }: { active: boolean }) {
  return (
    <Link
      to="/settings"
      aria-label="Settings"
      title="Settings"
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex size-touch-target shrink-0 items-center justify-center rounded-tab md:hidden",
        "transition-colors duration-(--ybz-motion-duration-hover) ease-standard",
        active
          ? "bg-state-active text-text-primary"
          : "text-text-muted hover:text-text-primary hover:bg-state-hover active:bg-state-active",
      )}
    >
      <Settings aria-hidden="true" size={18} strokeWidth={1.75} />
    </Link>
  );
}

/**
 * The app frame: 100dvh, sidebar on desktop, tab bar on phones, a top bar with place
 * search, and one scroll container (<main>) for the page. Sets the document title and
 * returns the scroll position to the top on every page switch.
 */
export function AppShell() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    document.title = documentTitleFor(pathname);
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [pathname]);

  return (
    <div
      className={cn(
        "flex h-dvh flex-col overflow-hidden bg-bg-page text-text-primary md:flex-row",
        "pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]",
      )}
    >
      <SkipLink targetId={MAIN_ID} />
      <Sidebar items={APP_ROUTES} className="hidden md:flex" />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <TopBar
          search={<LocationSearch />}
          actions={
            <>
              <UseMyLocationButton />
              <SettingsLink active={pathname === "/settings" || pathname === "/about"} />
            </>
          }
        />
        <main
          id={MAIN_ID}
          ref={mainRef}
          tabIndex={-1}
          className="relative isolate flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain outline-none"
        >
          <Outlet />
        </main>
        <TabBar items={APP_ROUTES} className="md:hidden" />
      </div>
    </div>
  );
}
