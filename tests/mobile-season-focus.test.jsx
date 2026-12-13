import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Overview from "../src/pages/Overview";
import Calendar from "../src/pages/Calendar";

vi.mock("../src/api/archiveApi", () => ({
  useGetSeasonsQuery: () => ({
    currentData: { items: [{ year: 2026 }, { year: 2025 }] },
    isSuccess: true,
  }),
  useGetSeasonSummaryQuery: ({ year }) => ({
    currentData: {
      summary: { season: { year, coverage: "complete" } },
      meta: {},
    },
    isSuccess: true,
    refetch: vi.fn(),
  }),
  useGetCalendarQuery: () => ({
    currentData: { items: [], page: { total: 0 }, meta: {} },
    isSuccess: true,
    refetch: vi.fn(),
  }),
  useGetEventQuery: () => ({}),
  useGetLayoutsQuery: () => ({}),
  useGetProfileQuery: () => ({}),
  useRefreshDataMutation: () => [vi.fn(), { isLoading: false }],
}));
vi.mock("../src/features/season/SeasonPanels", () => ({
  SeasonAroundRace: () => <p>Race fixture</p>,
}));
afterEach(cleanup);

test.each([
  ["Home", Overview],
  ["Calendar", Calendar],
])(
  "%s keeps its focused native season select mounted across year changes",
  (_, Page) => {
    render(
      <MemoryRouter initialEntries={["/?season=2026"]}>
        <Page />
      </MemoryRouter>,
    );
    const select = screen.getByRole("combobox", { name: "Season" });
    select.focus();
    fireEvent.change(select, { target: { value: "2025" } });
    expect(screen.getByRole("combobox", { name: "Season" })).toBe(select);
    expect(select).toHaveFocus();
    expect(select).toHaveValue("2025");
  },
);
