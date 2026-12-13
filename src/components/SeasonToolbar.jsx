import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { APEX_SIZES } from "../design-system/apex.tokens";
import { Button } from "./ui";
import "../design-system/season-toolbar.css";

/** Shared season control layout; callers retain query and refresh ownership. */
export function SeasonToolbar({ selector, children }) {
  return (
    <div className="season-toolbar" role="group" aria-label="Season controls">
      {selector}
      {children}
    </div>
  );
}

export function SeasonRefreshButton({ label, children = label, ...props }) {
  const busy = children !== label;
  return (
    <Button
      variant="secondary"
      className={`season-refresh${busy ? " is-busy" : ""}`}
      aria-label={children}
      title={children}
      {...props}
    >
      <ArrowClockwiseIcon aria-hidden size={APEX_SIZES.icon} />
      {busy ? (
        <span>{children}</span>
      ) : (
        <>
          <span className="season-refresh-full" aria-hidden>
            {label}
          </span>
          <span className="season-refresh-short" aria-hidden>
            Refresh
          </span>
        </>
      )}
    </Button>
  );
}
