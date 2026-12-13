import { afterEach, expect, test, vi } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { archiveApi, objectResponse } from "../src/api/archiveApi";
import Explore from "../src/pages/Explore";
import Profile from "../src/pages/Profile";
import Compare, { ComparisonResult } from "../src/pages/Compare";
import EntityPicker from "../src/components/EntityPicker";
import contract from "../contracts/openapi.json";
const meta = {
  snapshotId: "stable",
  coverage: "partial",
  verification: "source-only",
  freshness: "fresh",
  sources: [],
  warnings: [],
};
test("comparison provenance has a shared inset without wrapping the classification table in a second padded body", () => {
  const { container } = render(
    <MemoryRouter>
      <ComparisonResult
        data={{
          meta,
          comparison: {
            left: { displayName: "Left" },
            right: { displayName: "Right" },
            fromYear: 2000,
            toYear: 2001,
            rows: [
              {
                metricKey: "wins",
                left: { value: 0, unit: "wins", coverage: "complete" },
                right: { value: null, unit: "wins", coverage: "unavailable" },
              },
            ],
          },
        }}
      />
    </MemoryRouter>,
  );
  expect(container.querySelector(".source-note")).toHaveClass(
    "source-note--inset",
  );
  expect(container.querySelector("table").closest(".panel-body")).toBeNull();
});
const collection = (items, more = false) => ({
  data: {
    items,
    page: {
      total: items.length,
      hasMore: more,
      nextCursor: more ? "next" : null,
    },
  },
  meta,
});
const entity = {
  id: "driver:one",
  displayName: "Example Driver",
  clientPath: "/drivers/driver%3Aone",
};
const profile = {
  id: entity.id,
  entity,
  kind: "driver",
  aliases: [],
  nationality: null,
  birthDate: null,
  metrics: [],
  features: [],
};
const result = {
  ...contract.paths["/drivers/{id}/results"].get.responses["200"].content[
    "application/json"
  ].example.data.items[0],
  id: "result:one",
  sessionId: "session:one",
  entry: {
    id: "entry:one",
    drivers: [entity],
    constructor: { id: "constructor:one", displayName: "Example Team" },
  },
  position: null,
  points: "0.50",
  eventContext: {
    event: {
      id: "event:one",
      name: "Example Grand Prix",
      year: 2024,
      round: 1,
      schedule: { date: "2024-07-07" },
    },
    session: {
      id: "session:one",
      label: "Race",
      kind: "race",
      schedule: { date: "2024-07-07" },
    },
  },
};
let stores = [];
afterEach(() => {
  cleanup();
  stores.forEach((s) => s.dispatch(archiveApi.util.resetApiState()));
  stores = [];
  vi.unstubAllGlobals();
});
function Location() {
  return <output data-testid="location">{useLocation().search}</output>;
}
function mount(url) {
  const store = configureStore({
    reducer: { [archiveApi.reducerPath]: archiveApi.reducer },
    middleware: (g) => g().concat(archiveApi.middleware),
  });
  stores.push(store);
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/explore" element={<Explore />} />
          <Route path="/drivers/:id" element={<Profile kind="driver" />} />
          <Route
            path="/constructors/:id"
            element={<Profile kind="constructor" />}
          />
          <Route path="/circuits/:id" element={<Profile kind="circuit" />} />
          <Route path="/compare" element={<Compare />} />
        </Routes>
        <Location />
      </MemoryRouter>
    </Provider>,
  );
}
function mock(handler) {
  const calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (req) => {
      const url = new URL(req.url);
      calls.push(url);
      const value = await handler(url);
      return new Response(JSON.stringify(value?.body || value), {
        status: value?.status || 200,
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
  return calls;
}
const seasons = collection([
  { id: "season:2024", year: 2024 },
  { id: "season:2023", year: 2023 },
]);
test("entity endpoints match the pinned contract and nullable comparison mapping is preserved", () => {
  for (const path of [
    "/drivers/{id}",
    "/constructors/{id}/results",
    "/circuits/{id}/events",
    "/circuits/{id}/layouts",
    "/comparisons",
    "/search",
  ])
    expect(contract.paths[path]).toBeDefined();
  expect(
    objectResponse({ data: { comparison: null }, meta }, "comparison")
      .comparison,
  ).toBeNull();
  expect(() => objectResponse({ data: {}, meta }, "profile")).toThrow();
});
test("explore searches structured entities, filters kinds and preserves URL state", async () => {
  const items = [
    {
      id: "driver:hamilton",
      kind: "driver",
      entity: {
        id: "driver:hamilton",
        displayName: "Lewis Hamilton",
        clientPath: "/drivers/driver%3Ahamilton",
      },
      evidenceId: "evidence:driver",
      context: null,
    },
    {
      id: "constructor:mercedes",
      kind: "constructor",
      entity: {
        id: "constructor:mercedes",
        displayName: "Mercedes",
        clientPath: "/constructors/constructor%3Amercedes",
      },
      evidenceId: "evidence:constructor",
      context: null,
    },
  ];
  const calls = mock((url) => {
    if (!url.pathname.endsWith("/search"))
      throw new Error(`Unexpected request: ${url}`);
    const kind = url.searchParams.get("kind");
    return collection(
      kind ? items.filter((item) => item.kind === kind) : items,
    );
  });
  mount("/explore?season=2024");
  expect(
    screen.getByRole("heading", { name: "Explore the archive" }),
  ).toBeInTheDocument();
  expect(screen.getAllByRole("tab")).toHaveLength(6);
  expect(screen.getByLabelText(/Find a driver/)).toHaveAttribute(
    "placeholder",
    "e.g. Hamilton or Monza",
  );
  expect(
    screen.getByText("Type at least two characters to search."),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Find a published archive item" }),
  ).not.toBeInTheDocument();
  await userEvent.type(screen.getByLabelText(/Find a driver/), "Hamilton");
  await userEvent.click(
    screen.getByRole("button", { name: "Search the archive" }),
  );
  expect(await screen.findByText("Lewis Hamilton")).toBeInTheDocument();
  expect(screen.queryByText("Answer from the archive")).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "View evidence for Lewis Hamilton" }),
  ).toHaveAttribute("href", "/evidence/evidence%3Adriver");
  expect(screen.getByRole("link", { name: "Lewis Hamilton" })).toHaveAttribute(
    "href",
    "/drivers/driver%3Ahamilton",
  );
  const first = calls.at(-1);
  expect(first.pathname).toBe("/api/v1/search");
  expect(first.searchParams.get("q")).toBe("Hamilton");
  expect(first.searchParams.has("kind")).toBe(false);
  expect(screen.getByTestId("location")).toHaveTextContent("season=2024");
  await userEvent.click(screen.getByRole("tab", { name: "Drivers" }));
  await waitFor(() =>
    expect(calls.at(-1).searchParams.get("kind")).toBe("driver"),
  );
  expect(screen.getByTestId("location")).toHaveTextContent("kind=driver");
  expect(screen.queryByText("Mercedes")).not.toBeInTheDocument();
});
test("explore keeps cursor pagination on the returned snapshot and has a recoverable empty state", async () => {
  const calls = mock((url) => {
    if (!url.pathname.endsWith("/search"))
      throw new Error(`Unexpected request: ${url}`);
    if (url.searchParams.get("q") === "zzzz") return collection([]);
    return {
      ...collection(
        [
          {
            id: "driver:one",
            kind: "driver",
            entity: {
              id: "driver:one",
              displayName: "Example Driver",
              clientPath: "/drivers/driver%3Aone",
            },
            evidenceId: "evidence:one",
            context: null,
          },
        ],
        true,
      ),
      meta: { ...meta, snapshotId: "snapshot:search" },
    };
  });
  mount("/explore");
  await userEvent.type(screen.getByLabelText(/Find a driver/), "Example");
  await userEvent.click(
    screen.getByRole("button", { name: "Search the archive" }),
  );
  await screen.findByText("Example Driver");
  await userEvent.click(screen.getByRole("button", { name: "Next page" }));
  await waitFor(() =>
    expect(calls.at(-1).searchParams.get("cursor")).toBe("next"),
  );
  expect(calls.at(-1).searchParams.get("snapshotId")).toBe("snapshot:search");
  expect(screen.getByTestId("location")).toHaveTextContent(
    "snapshot=snapshot%3Asearch",
  );
  await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
  await userEvent.type(screen.getByLabelText(/Find a driver/), "zzzz");
  await userEvent.click(
    screen.getByRole("button", { name: "Search the archive" }),
  );
  expect(
    await screen.findByText("No published matches for “zzzz”"),
  ).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "Clear search" })).toHaveLength(
    2,
  );
  expect(calls.some((url) => url.pathname.endsWith("/questions"))).toBe(false);
});
test("explore provides task-led browse paths before a search is entered", () => {
  mount("/explore");
  expect(screen.getByRole("textbox", { name: /Find a driver/ })).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Browse by route" }),
  ).toBeVisible();
  expect(
    screen.getByRole("navigation", { name: "Browse archive routes" }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Find a race" })).toHaveAttribute(
    "href",
    `/calendar?season=${new Date().getUTCFullYear()}`,
  );
  expect(screen.getByRole("link", { name: "Browse drivers" })).toHaveAttribute(
    "href",
    `/standings?season=${new Date().getUTCFullYear()}&kind=drivers`,
  );
  expect(
    screen.queryByRole("link", { name: "Browse published records" }),
  ).not.toBeInTheDocument();
});
test("profile history keeps decimal points and resets pagination when the season changes", async () => {
  const calls = mock((url) =>
    url.pathname.endsWith("/seasons")
      ? seasons
      : url.pathname.endsWith("/results")
        ? collection([result], !url.searchParams.has("cursor"))
        : { data: { profile }, meta },
  );
  mount("/drivers/driver%3Aone?season=2024");
  await screen.findByRole("heading", { name: "Example Driver" });
  await screen.findByText("0.50");
  expect(
    await screen.findByRole("link", { name: "Example Grand Prix" }),
  ).toHaveAttribute("href", "/events/event%3Aone?season=2024");
  await userEvent.click(screen.getByRole("button", { name: "Next page" }));
  await waitFor(() =>
    expect(calls.filter((u) => u.pathname.endsWith("/results"))).toHaveLength(
      2,
    ),
  );
  const second = calls.filter((u) => u.pathname.endsWith("/results"))[1];
  expect(second.searchParams.get("year")).toBe("2024");
  expect(second.searchParams.get("snapshotId")).toBe("stable");
  await userEvent.selectOptions(
    screen.getByLabelText("History season"),
    "2023",
  );
  await waitFor(() =>
    expect(calls.some((u) => u.searchParams.get("year") === "2023")).toBe(true),
  );
  expect(screen.getByTestId("location")).not.toHaveTextContent("cursor");
});

test("profile metadata, comparison action and history controls are inset by shared panel bodies", async () => {
  mock((url) =>
    url.pathname.endsWith("/seasons")
      ? seasons
      : url.pathname.endsWith("/results")
        ? collection([result])
        : { data: { profile }, meta },
  );
  mount("/drivers/driver%3Aone?season=2024");
  const compare = await screen.findByRole("link", { name: "Compare drivers" });
  expect(compare.closest(".panel-body")).not.toBeNull();
  expect(
    screen.getByText(/Career metrics are not supplied/).closest(".panel-body"),
  ).not.toBeNull();
  expect(
    screen.getByLabelText("History season").closest(".panel-body"),
  ).not.toBeNull();
});
test.each([
  ["constructor", "constructors"],
  ["circuit", "circuits"],
])("%s profile uses its own history shape", async (kind, plural) => {
  const p = {
    ...profile,
    kind,
    entity: { id: `${kind}:one`, displayName: "Selected record" },
  };
  mock((url) =>
    url.pathname.endsWith("/seasons")
      ? seasons
      : url.pathname.endsWith(kind === "circuit" ? "/events" : "/results")
        ? collection(
            kind === "circuit"
              ? [
                  {
                    id: "event:one",
                    name: "Example Grand Prix",
                    year: 2024,
                    round: 1,
                    schedule: { date: null },
                  },
                ]
              : [result],
          )
        : { data: { profile: p }, meta },
  );
  mount(`/${plural}/${kind}%3Aone?season=2024`);
  await screen.findByRole("heading", { name: "Selected record" });
  if (kind === "circuit")
    expect(
      await screen.findByRole("link", { name: "Example Grand Prix" }),
    ).toHaveAttribute("href", "/events/event%3Aone?season=2024");
  else await screen.findByText("0.50");
});
test("profile loading, missing-record errors and retry preserve the selection", async () => {
  let release;
  let attempt = 0;
  mock(async (url) => {
    if (url.pathname.endsWith("/seasons")) return seasons;
    attempt++;
    if (attempt === 1) {
      await new Promise((resolve) => {
        release = resolve;
      });
      return { status: 404, body: { error: { message: "missing" } } };
    }
    return { data: { profile }, meta };
  });
  mount("/drivers/driver%3Aone?season=2024");
  await waitFor(() => expect(release).toBeTypeOf("function"));
  expect(screen.getAllByText("Loading historical data").length).toBeGreaterThan(
    0,
  );
  release();
  await screen.findByText("Record not found");
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("heading", { name: "Example Driver" });
  expect(screen.getByTestId("location")).toHaveTextContent("season=2024");
});
test("empty history and progression retain explicit missing data", async () => {
  const calls = mock((url) =>
    url.pathname.endsWith("/seasons")
      ? seasons
      : url.pathname.includes("progression") ||
          url.pathname.endsWith("/results")
        ? collection([])
        : { data: { profile }, meta },
  );
  mount("/drivers/driver%3Aone?season=2024");
  await screen.findByText("No records available");
  await userEvent.click(
    screen.getByRole("tab", { name: "Championship progression" }),
  );
  await waitFor(() =>
    expect(
      calls.some(
        (u) =>
          u.pathname === "/api/v1/seasons/2024/standings/drivers/progression" &&
          u.searchParams.get("entityId") === "driver:one",
      ),
    ).toBe(true),
  );
  await screen.findByText("No records available");
});
test("comparison deep link uses exact filters and renders unavailable metrics without zeros", async () => {
  const calls = mock((url) =>
    url.pathname.endsWith("/seasons")
      ? seasons
      : {
          data: { comparison: null },
          meta: {
            ...meta,
            coverage: "unavailable",
            warnings: [{ message: "Audited scoring is pending" }],
          },
        },
  );
  mount(
    "/compare?kind=driver&leftId=driver%3Aone&rightId=driver%3Atwo&fromYear=2023&toYear=2024&metric=points&run=1",
  );
  await screen.findByText("Comparison metrics unavailable");
  const req = calls.find((u) => u.pathname.endsWith("/comparisons"));
  expect(req.searchParams.get("metric")).toBe("points");
  expect(req.searchParams.get("fromYear")).toBe("2023");
  expect(req.searchParams.get("rightId")).toBe("driver:two");
  expect(screen.getByText("Audited scoring is pending")).toBeInTheDocument();
});
test("invalid comparison range or circuit points never issues an API comparison", async () => {
  const calls = mock(() => seasons);
  mount(
    "/compare?kind=circuit&leftId=circuit%3Aone&rightId=circuit%3Atwo&fromYear=2024&toYear=2023&metric=points&run=1",
  );
  await waitFor(() =>
    expect(
      screen.getAllByRole("option", { name: /^2024$/ }).length,
    ).toBeGreaterThan(0),
  );
  expect(
    screen.getByRole("button", { name: "Compare records" }),
  ).toBeDisabled();
  expect(calls.some((u) => u.pathname.endsWith("/comparisons"))).toBe(false);
  expect(
    screen.getByText("The start season must be no later than the end season."),
  ).toBeInTheDocument();
});
test("comparison data preserves exact supplied values and metric coverage", () => {
  render(
    <MemoryRouter>
      <ComparisonResult
        data={{
          meta,
          comparison: {
            left: { displayName: "Left" },
            right: { displayName: "Right" },
            fromYear: 2023,
            toYear: 2024,
            rows: [
              {
                metricKey: "points",
                left: { value: "0.50", unit: "points", coverage: "partial" },
                right: { value: null, unit: "points", coverage: "unavailable" },
              },
            ],
          },
        }}
      />
    </MemoryRouter>,
  );
  expect(
    screen.getByText("0.50 · points · partial coverage"),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Not supplied · points · unavailable coverage"),
  ).toBeInTheDocument();
});

test("reusable entity picker searches by name and writes the canonical selection", async () => {
  const calls = mock((url) =>
    url.pathname.endsWith("/search")
      ? collection([{ id: entity.id, kind: "driver", entity, context: null }])
      : seasons,
  );
  function PickerHarness() {
    const [value, setValue] = useState("");
    return (
      <>
        <EntityPicker
          label="Driver"
          kind="driver"
          value={value}
          onChange={(next) => setValue(next)}
        />
        <output data-testid="picked">{value}</output>
      </>
    );
  }
  render(
    <Provider
      store={configureStore({
        reducer: { [archiveApi.reducerPath]: archiveApi.reducer },
        middleware: (g) => g().concat(archiveApi.middleware),
      })}
    >
      <PickerHarness />
    </Provider>,
  );
  const input = screen.getByRole("combobox", { name: "Driver" });
  await userEvent.type(input, "Example");
  await userEvent.click(
    await screen.findByRole("option", { name: /Example Driver/ }),
  );
  expect(screen.getByTestId("picked")).toHaveTextContent("driver:one");
  expect(screen.getByText("Example Driver")).toBeInTheDocument();
  expect(calls.some((url) => url.searchParams.get("q") === "Example")).toBe(
    true,
  );
});
