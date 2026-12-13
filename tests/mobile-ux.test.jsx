import { afterEach, expect, test, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import AppShell, { Navigation } from "../src/components/AppShell";
import { readFileSync } from "node:fs";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("enlarged masthead and popovers retain viewport bounds and scrolling", () => {
  const reflow = readFileSync("src/design-system/reflow.css", "utf8");
  expect(reflow).toMatch(/\.apex-layout \.topbar\s*\{[^}]*flex-wrap:\s*wrap/s);
  expect(reflow).toMatch(
    /\.mobile-theme\s*\{[^}]*margin-inline-start:\s*auto/s,
  );
  const shell = readFileSync("src/styles/components.css", "utf8");
  expect(shell).toMatch(
    /\.nav-more-menu\s*\{[^}]*min-width:\s*0[^}]*max-width:[^}]*max-height:[^}]*overflow-y:\s*auto/s,
  );
  const display = readFileSync("src/design-system/schedule-time.css", "utf8");
  expect(display).toMatch(
    /\.display-preferences-body\s*\{[^}]*max-height:[^}]*overflow-y:\s*auto/s,
  );
  expect(display).toMatch(
    /@media \(max-width: 359px\)[\s\S]*\.display-preferences-body\s*\{[^}]*padding-inline:\s*var\(--apex-space-3\)/,
  );
  expect(display).toMatch(
    /\.display-preferences-body \.field select\s*\{[^}]*padding-inline:\s*var\(--apex-space-2\)/s,
  );
  const toolbar = readFileSync("src/design-system/season-toolbar.css", "utf8");
  expect(toolbar).toMatch(
    /flex:\s*1\s+1\s+var\(--apex-size-ui-menu-min-width\)/,
  );
});

test("More dismisses on outside pointer and focus without stealing focus", async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <Navigation mobile />
      <button>Outside</button>
    </MemoryRouter>,
  );
  const more = screen.getByRole("button", { name: "More" });
  const outside = screen.getByRole("button", { name: "Outside" });
  await user.click(more);
  await user.click(outside);
  expect(more).toHaveAttribute("aria-expanded", "false");
  expect(outside).toHaveFocus();
  await user.click(more);
  await user.tab();
  expect(screen.getByRole("link", { name: "Ask" })).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(more).toHaveFocus();
  await user.click(more);
  act(() => outside.focus());
  expect(more).toHaveAttribute("aria-expanded", "false");
});

test("mobile masthead retains a filled brand mark and Display restores focus only on Escape", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const store = configureStore({
    reducer: { preferences: () => ({ theme: "dark" }) },
  });
  const user = userEvent.setup();
  const { container } = render(
    <Provider store={store}>
      <MemoryRouter>
        <AppShell>
          <button>Outside</button>
        </AppShell>
      </MemoryRouter>
    </Provider>,
  );
  expect(container.querySelector(".mobile-brand svg")).not.toBeNull();
  const summary = screen.getByText("Display").closest("summary");
  const details = summary.parentElement;
  await user.click(summary);
  expect(details).toHaveAttribute("open");
  const appearance = within(details).getByRole("combobox", {
    name: "Appearance",
  });
  appearance.focus();
  await user.keyboard("{Escape}");
  expect(details).not.toHaveAttribute("open");
  expect(summary).toHaveFocus();
  await user.click(summary);
  await user.click(screen.getByRole("button", { name: "Outside" }));
  expect(details).not.toHaveAttribute("open");
  expect(screen.getByRole("button", { name: "Outside" })).toHaveFocus();
});
