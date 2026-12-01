import { Link } from "react-router";
import { EmptyState } from "@/components/ui";
import { Page } from "./Page";

/** The 404 route: says what happened and links back to Today. */
export function NotFound() {
  return (
    <Page title="Page not found" width="panel">
      <EmptyState
        title="There is no page at this address"
        body="The link may be out of date. Today's weather is one step away."
        actions={
          <Link
            to="/"
            className={
              "inline-flex items-center justify-center whitespace-nowrap bg-action-bg text-action-text text-button " +
              "rounded-control px-[1.1rem] py-[0.65rem] min-h-touch-target md:min-h-control " +
              "hover:opacity-85 active:opacity-65 transition-opacity duration-(--ybz-motion-duration-hover) ease-standard"
            }
          >
            Go to Today
          </Link>
        }
      />
    </Page>
  );
}
