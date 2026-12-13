import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Analytics from "../src/pages/Analytics";

const state = vi.hoisted(() => ({ dashboard: undefined, pending: false }));
vi.mock("../src/api/archiveApi", () => ({
  useGetAnalyticsDashboardQuery: () => ({
    currentData: state.pending
      ? undefined
      : { analyticsDashboard: state.dashboard },
    isFetching: state.pending,
  }),
  useGetDriverComparisonQuery: () => ({}),
  useGetProfileQuery: () => ({}),
  useGetLayoutsQuery: () => ({}),
}));
vi.mock("../src/features/analytics/components/EChart", () => ({
  default: () => <div>Chart fixture</div>,
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  state.pending = false;
  state.dashboard = undefined;
});

function mount(query = "season=2026", desktop = false) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: desktop })),
  );
  return render(
    <MemoryRouter initialEntries={[`/analytics?${query}`]}>
      <Analytics />
    </MemoryRouter>,
  );
}

test("mobile filter disclosure starts closed with visible season/session and one lean heading", async () => {
  const { container } = mount();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Performance Analytics",
  );
  expect(screen.queryByText("PERFORMANCE ANALYTICS")).not.toBeInTheDocument();
  expect(
    screen.queryByText(/Read the published archive as/),
  ).not.toBeInTheDocument();
  const summary = screen.getByText("Filters").closest("summary");
  expect(summary).toHaveTextContent("2026 · Race");
  expect(summary.closest("details")).not.toHaveAttribute("open");
  await userEvent.click(summary);
  expect(summary.closest("details")).toHaveAttribute("open");
  expect(
    within(summary.closest("details"))
      .getAllByRole("combobox")
      .map((el) => el.labels[0].textContent),
  ).toEqual(["Season", "Session", "Driver", "Constructor", "Circuit"]);
  expect(container.querySelector(".analytics-filter-disclosure")).toBe(
    summary.closest("details"),
  );
});

test("desktop starts expanded and deliberate toggle survives loading and filter updates", async () => {
  mount("season=2026", true);
  const summary = screen.getByText("Filters").closest("summary");
  const details = summary.closest("details");
  expect(details).toHaveAttribute("open");
  await userEvent.click(summary);
  expect(details).not.toHaveAttribute("open");
  await userEvent.click(summary);
  state.pending = true;
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: "Session" }),
    "qualifying",
  );
  expect(details).toHaveAttribute("open");
  expect(summary).toHaveTextContent("2026 · Qualifying");
  expect(screen.getByRole("combobox", { name: "Session" })).toHaveValue(
    "qualifying",
  );
});

test("closed scope names every selected restriction without exposing opaque pending IDs", () => {
  state.dashboard = {
    filterOptions: { drivers: [{ id: "driver:one", name: "Example One" }] },
    qualifyingVsFinish: [],
    constructorContribution: [],
    circuitPerformance: { cells: [] },
  };
  mount(
    "season=2026&sessionType=sprint&driverIds=driver:one,opaque-driver&constructorIds=opaque-team&circuitIds=opaque-circuit&fromRound=2&toRound=8&snapshotId=pinned",
  );
  const summary = screen.getByText("Filters").closest("summary");
  expect(summary).toHaveTextContent("2026 · Sprint");
  expect(summary).toHaveTextContent("Example One");
  expect(summary).toHaveTextContent(/1 driver.*unavailable/i);
  expect(summary).toHaveTextContent(/1 constructor.*unavailable/i);
  expect(summary).toHaveTextContent(/1 circuit.*unavailable/i);
  expect(summary).toHaveTextContent("Rounds 2–8");
  expect(summary).toHaveTextContent("Pinned publication");
  expect(summary.textContent).not.toContain("opaque");
  const scope = screen.getByRole("region", {
    name: "Analysis scope and summary",
  });
  const links = within(scope).getByRole("link", {
    name: "Explore the archive",
  }).parentElement;
  expect(
    within(links).getByRole("link", { name: "Overview" }),
  ).toBeInTheDocument();
  expect(links.previousElementSibling).toHaveClass(
    "analytics-scope-summary-caption",
  );
});

test.each([
  ["qualifying", true, "Qualifying versus finish"],
  ["qualifying", false, "Selected-result points progression"],
  ["race", true, "Selected-result points progression"],
  ["sprint", true, "Selected-result points progression"],
])(
  "%s with paired data %s gives the appropriate chart first DOM and full row",
  (session, paired, first) => {
    state.dashboard = {
      qualifyingVsFinish: paired
        ? [{ driverName: "Example One", qualifying: 1, finish: 2 }]
        : [],
      constructorContribution: [],
      circuitPerformance: { cells: [] },
    };
    const { container } = mount(`season=2026&sessionType=${session}`);
    const grid = container.querySelector(".analytics-chart-grid");
    expect(
      within(grid.firstElementChild).getByRole("heading", { name: first }),
    ).toBeInTheDocument();
    expect(grid.firstElementChild).toHaveClass("analytics-primary-chart");
    expect(grid.children[1]).not.toHaveClass("analytics-primary-chart");
    expect(
      within(grid).getAllByRole("heading", {
        name: "Selected-result points progression",
      }),
    ).toHaveLength(1);
    expect(
      within(grid).getAllByRole("heading", {
        name: "Qualifying versus finish",
      }),
    ).toHaveLength(1);
  },
);
