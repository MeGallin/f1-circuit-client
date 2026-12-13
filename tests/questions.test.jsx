import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Questions from "../src/pages/Questions";
import ArchiveQuestionResult from "../src/components/ArchiveQuestionResult";
import { archiveApi } from "../src/api/archiveApi";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test("archive details use readable championship and coverage labels", async () => {
  render(
    <MemoryRouter>
      <ArchiveQuestionResult
        result={{
          status: "answered",
          values: {
            answer: "Michael Schumacher won the championship.",
            championshipStatus: "final",
            champion: "Michael Schumacher",
            points: "108",
            coverageNote: "Finality corroborated by the published calendar.",
            coverage: "partial",
            missingYears: [{ year: 2021 }],
            missingEvents: [{ event: "Example race" }],
            comparisonFromYear: 2022,
            comparisonToYear: 2023,
          },
          evidenceIds: [],
        }}
      />
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByText("Archive details"));
  for (const label of [
    "Championship status",
    "Champion",
    "Points",
    "Coverage note",
    "Coverage",
    "Missing seasons",
    "Missing races",
    "Compared from year",
    "Compared to year",
  ])
    expect(screen.getByText(label)).toBeVisible();
  for (const raw of [
    "championshipStatus",
    "coverageNote",
    "missingYears",
    "missingEvents",
    "comparisonFromYear",
    "comparisonToYear",
  ])
    expect(screen.queryByText(raw)).not.toBeInTheDocument();
});

function mount(route = "/questions") {
  const store = configureStore({
    reducer: { [archiveApi.reducerPath]: archiveApi.reducer },
    middleware: (g) => g().concat(archiveApi.middleware),
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/questions" element={<Questions />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

test("idle composer has rolling archive guidance and no stale season example or redundant empty card", () => {
  mount();
  expect(screen.queryByText(/2000 season onward/)).not.toBeInTheDocument();
  expect(
    screen.queryByRole("option", { name: /2000 World Championship/ }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Ready when you are")).not.toBeInTheDocument();
  expect(
    screen.getByRole("option", {
      name: "Who won the 2021 Drivers’ Championship?",
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Race results cover a rolling 20-season archive."),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Check available seasons" }),
  ).toHaveAttribute("href", "/calendar");
});

test("available seasons link retains the active season context without a new request", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  mount("/questions?season=2024");
  expect(
    screen.getByRole("link", { name: "Check available seasons" }),
  ).toHaveAttribute("href", "/calendar?season=2024");
  expect(fetch).not.toHaveBeenCalled();
});

test("question form toggles to an answer result and resets to the form", async () => {
  vi.stubEnv("VITE_ENABLE_QUESTION_LAYER", "true");
  let body;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request) => {
      if (new URL(request.url).pathname.endsWith("/search"))
        return new Response(
          JSON.stringify({
            data: {
              items: [
                {
                  id: "driver:one",
                  kind: "driver",
                  entity: { displayName: "Example Driver" },
                  context: null,
                },
              ],
              page: { total: 1, hasMore: false, nextCursor: null },
            },
            meta: { snapshotId: "search", coverage: "complete", sources: [] },
          }),
          { headers: { "Content-Type": "application/json" } },
        );
      body = await request.json();
      return new Response(
        JSON.stringify({
          data: {
            questionResult: {
              status: "answered",
              resolvedIntent: "driver.wins",
              templateKey: "driver.metric",
              values: {
                answer: "Lewis Hamilton has 0.50 wins in the archive.",
                value: "0.50",
                covered: true,
              },
              evidenceIds: ["evidence:one"],
            },
          },
          meta: {
            snapshotId: "snapshot:one",
            coverage: "partial",
            freshness: "fresh",
            verification: "source-only",
            sources: [],
          },
        }),
        { headers: { "Content-Type": "application/json" } },
      );
    }),
  );
  mount();
  await userEvent.type(screen.getByLabelText("Question"), "How many wins?");
  expect(screen.getByText("Add context")).toBeInTheDocument();
  expect(screen.getByLabelText("Season year")).not.toBeVisible();
  await userEvent.click(screen.getByText("Add context"));
  await userEvent.type(screen.getByLabelText("Season year"), "2024");
  await userEvent.type(screen.getByLabelText("Driver"), "Example");
  await userEvent.click(
    await screen.findByRole("option", { name: /Example Driver/ }),
  );
  await userEvent.click(screen.getByRole("button", { name: "Ask question" }));
  expect(
    await screen.findByText("Lewis Hamilton has 0.50 wins in the archive."),
  ).toBeInTheDocument();
  expect(screen.getByText("0.50")).toBeInTheDocument();
  expect(screen.getByText("true")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Clear question" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Archive result" }),
  ).toBeInTheDocument();
  expect(screen.getByText("Submitted question")).toBeInTheDocument();
  expect(screen.getByText("Browse matching archive items")).toBeInTheDocument();
  expect(screen.queryByLabelText("Question")).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "View source evidence" }),
  ).toHaveAttribute("href", "/evidence/evidence%3Aone");
  expect(body).toEqual({
    text: "How many wins?",
    context: {
      year: 2024,
      eventId: null,
      sessionId: null,
      driverId: "driver:one",
      constructorId: null,
    },
  });
  const clearButton = screen.getByRole("button", { name: "Clear question" });
  clearButton.focus();
  expect(clearButton).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByLabelText("Question")).toHaveValue("");
  expect(screen.getByLabelText("Example question")).toHaveValue("");
  expect(
    screen.queryByText("Lewis Hamilton has 0.50 wins in the archive."),
  ).not.toBeInTheDocument();
  expect(await screen.findByRole("textbox", { name: "Question" })).toHaveValue(
    "",
  );
  expect(screen.getByRole("textbox", { name: "Question" })).toHaveFocus();
});

test("question clarification stays explicit and offers supplied choices", async () => {
  vi.stubEnv("VITE_ENABLE_QUESTION_LAYER", "true");
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            data: {
              questionResult: {
                status: "clarification",
                message: "Which season do you mean?",
                choices: [
                  {
                    label: "2024 season",
                    context: {
                      year: 2024,
                      eventId: null,
                      sessionId: null,
                      driverId: null,
                      constructorId: null,
                    },
                  },
                ],
              },
            },
            meta: {
              snapshotId: "snapshot:one",
              coverage: "partial",
              freshness: "fresh",
              verification: "source-only",
              sources: [],
            },
          }),
          { headers: { "Content-Type": "application/json" } },
        ),
    ),
  );
  mount();
  await userEvent.type(screen.getByLabelText("Question"), "Who won?");
  await userEvent.click(screen.getByRole("button", { name: "Ask question" }));
  expect(
    await screen.findByText("Which season do you mean?"),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "2024 season" }),
  ).toBeInTheDocument();
});

test("question capability is available before any submission", () => {
  vi.stubEnv("VITE_ENABLE_QUESTION_LAYER", "true");
  mount();
  expect(
    screen.getByRole("heading", { name: "Ask the archive" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Write a complete question" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Ask question" }),
  ).toBeInTheDocument();
  expect(screen.getByPlaceholderText(/Ask about a race/)).toBeInTheDocument();
  expect(
    screen.getByText(
      "Ask one question at a time. Include names and dates where relevant. Answers show their sources.",
    ),
  ).toBeInTheDocument();
});

test("clarification choices preserve the submitted wording and send only canonical context", async () => {
  const bodies = [];
  const context = {
    year: null,
    eventId: null,
    sessionId: null,
    driverId: null,
    constructorId: null,
    entitySelections: { comparisonDriverName: "driver:michael" },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request) => {
      bodies.push(await request.json());
      return new Response(
        JSON.stringify({
          data: {
            questionResult: {
              status: "clarification",
              message: "Which driver do you mean?",
              choices: [{ label: "Michael Schumacher", context }],
            },
          },
          meta: { sources: [], coverage: "partial" },
        }),
        { headers: { "Content-Type": "application/json" } },
      );
    }),
  );
  mount();
  expect(
    screen.getByText(
      "Ask one question at a time. Include names and dates where relevant. Answers show their sources.",
    ),
  ).toBeInTheDocument();
  expect(
    screen
      .getByRole("button", { name: "Ask question" })
      .compareDocumentPosition(screen.getByText("Add context")) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    screen
      .getByText("Explore the archive")
      .compareDocumentPosition(
        screen.getByRole("button", { name: "Ask question" }),
      ) & Node.DOCUMENT_POSITION_PRECEDING,
  ).toBeTruthy();
  await userEvent.type(
    screen.getByLabelText("Question"),
    "When was Schumacher's last race?",
  );
  await userEvent.click(screen.getByRole("button", { name: "Ask question" }));
  await userEvent.click(
    await screen.findByRole("button", { name: "Michael Schumacher" }),
  );
  expect(bodies.at(-1)).toEqual({
    text: "When was Schumacher's last race?",
    context,
  });
});

test("example selector fills the composer without submitting", async () => {
  vi.stubEnv("VITE_ENABLE_QUESTION_LAYER", "true");
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  mount();
  const exampleSelect = screen.getByLabelText("Example question");
  const options = [...exampleSelect.querySelectorAll("option")];
  expect(options).toHaveLength(11);
  expect(options[0]).toHaveTextContent("Choose an example question");
  exampleSelect.focus();
  expect(exampleSelect).toHaveFocus();
  await userEvent.selectOptions(
    exampleSelect,
    "Which driver has had the most fifth-place finishes?",
  );
  expect(screen.getByLabelText("Question")).toHaveValue(
    "Which driver has had the most fifth-place finishes?",
  );
  expect(
    screen.getByRole("button", { name: "Ask question" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Archive result" }),
  ).not.toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
  const form = screen
    .getByRole("region", { name: "Write a complete question" })
    .querySelector("form");
  const childIndex = (selector) =>
    [...form.children].indexOf(form.querySelector(selector));
  expect(
    [...form.children].indexOf(exampleSelect.closest(".field")),
  ).toBeLessThan(childIndex(".questions-form__text"));
  expect(childIndex(".questions-form__text")).toBeLessThan(
    childIndex(".question-form-actions"),
  );
  expect(childIndex(".question-form-actions")).toBeLessThan(
    childIndex(".question-context-disclosure"),
  );
  expect(
    screen.getByText("Add context").closest("details"),
  ).not.toHaveAttribute("open");
  expect(
    screen.getByText("Race results cover a rolling 20-season archive."),
  ).toBeInTheDocument();
});

test("loading switches to a focused result view with a clear action", async () => {
  vi.stubEnv("VITE_ENABLE_QUESTION_LAYER", "true");
  let resolveRequest;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    ),
  );
  mount();
  await userEvent.type(
    screen.getByLabelText("Question"),
    "Which driver has the most wins?",
  );
  await userEvent.click(screen.getByRole("button", { name: "Ask question" }));
  expect(screen.queryByLabelText("Question")).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Archive result" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Interpreting the published archive"),
  ).toBeInTheDocument();
  const clearButton = screen.getByRole("button", { name: "Clear question" });
  clearButton.focus();
  await userEvent.keyboard("{Enter}");
  expect(await screen.findByRole("textbox", { name: "Question" })).toHaveValue(
    "",
  );
  expect(screen.getByRole("textbox", { name: "Question" })).toHaveFocus();
  expect(screen.getByLabelText("Question")).toBeInTheDocument();
  resolveRequest(
    new Response(
      JSON.stringify({
        data: {
          questionResult: {
            status: "unavailable",
            message: "The optional interpreter is not available.",
          },
        },
      }),
      { headers: { "Content-Type": "application/json" } },
    ),
  );
});

test("clearing a pending question aborts its request and restores composer focus", async () => {
  let requestSignal;
  vi.stubGlobal(
    "fetch",
    vi.fn((request) => {
      requestSignal = request.signal;
      return new Promise((resolve) => {
        request.signal.addEventListener("abort", () =>
          resolve(new Response("{}")),
        );
      });
    }),
  );
  mount();
  await userEvent.type(screen.getByLabelText("Question"), "Who won in 2023?");
  await userEvent.click(screen.getByRole("button", { name: "Ask question" }));
  await waitFor(() => expect(requestSignal).toBeDefined());
  await userEvent.click(screen.getByRole("button", { name: "Clear question" }));
  expect(requestSignal.aborted).toBe(true);
  expect(screen.getByLabelText("Question")).toHaveFocus();
  expect(screen.getByLabelText("Question")).toHaveValue("");
});

test("transport retry retains the original question and submitted optional year", async () => {
  const bodies = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request) => {
      bodies.push(await request.json());
      return new Response(JSON.stringify({ message: "unavailable" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
  mount();
  await userEvent.type(
    screen.getByLabelText("Question"),
    "How many wins for Verstappen?",
  );
  await userEvent.click(screen.getByText("Add context"));
  await userEvent.type(screen.getByLabelText("Season year"), "2023");
  await userEvent.click(screen.getByRole("button", { name: "Ask question" }));
  await userEvent.click(
    await screen.findByRole("button", { name: "Try again" }),
  );
  await waitFor(() => expect(bodies).toHaveLength(2));
  expect(bodies[1]).toEqual(bodies[0]);
  expect(bodies[1].text).toBe("How many wins for Verstappen?");
  expect(bodies[1].context.year).toBe(2023);
  await userEvent.click(screen.getByRole("button", { name: "Clear question" }));
  expect(screen.getByLabelText("Season year")).toHaveValue(null);
});

test("a late cleared response cannot replace the next question", async () => {
  let releaseOld;
  const response = (answer) =>
    new Response(
      JSON.stringify({
        data: {
          questionResult: {
            status: "answered",
            values: { answer },
            evidenceIds: [],
          },
        },
        meta: { snapshotId: "fixture" },
      }),
      { headers: { "Content-Type": "application/json" } },
    );
  let calls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      calls++;
      return calls === 1
        ? new Promise((resolve) => {
            releaseOld = resolve;
          })
        : Promise.resolve(response("New answer"));
    }),
  );
  mount();
  await userEvent.type(screen.getByLabelText("Question"), "Old question");
  await userEvent.click(screen.getByRole("button", { name: "Ask question" }));
  await waitFor(() => expect(releaseOld).toBeDefined());
  await userEvent.click(screen.getByRole("button", { name: "Clear question" }));
  await userEvent.type(screen.getByLabelText("Question"), "New question");
  await userEvent.click(screen.getByRole("button", { name: "Ask question" }));
  expect(await screen.findByText("New answer")).toBeInTheDocument();
  releaseOld(response("Stale answer"));
  await waitFor(() =>
    expect(screen.getByText("New answer")).toBeInTheDocument(),
  );
  expect(screen.queryByText("Stale answer")).not.toBeInTheDocument();
  expect(screen.getByText("New question")).toBeInTheDocument();
});

test("request errors switch to the result view and can be cleared", async () => {
  vi.stubEnv("VITE_ENABLE_QUESTION_LAYER", "true");
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify({ message: "Service unavailable" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        }),
    ),
  );
  mount();
  await userEvent.type(
    screen.getByLabelText("Question"),
    "Which driver has the most wins?",
  );
  await userEvent.click(screen.getByRole("button", { name: "Ask question" }));
  expect(
    await screen.findByText("We could not load this data"),
  ).toBeInTheDocument();
  expect(screen.queryByLabelText("Question")).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Clear question" }),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Clear question" }));
  expect(await screen.findByRole("textbox", { name: "Question" })).toHaveValue(
    "",
  );
  expect(screen.getByRole("textbox", { name: "Question" })).toHaveFocus();
});

test("unavailable answers stay explicit and can be cleared", async () => {
  vi.stubEnv("VITE_ENABLE_QUESTION_LAYER", "true");
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            data: {
              questionResult: {
                status: "unavailable",
                message: "The optional interpreter is not available.",
                reasonCode: "QUESTION_INTERPRETER_DISABLED",
              },
            },
            meta: {
              snapshotId: "snapshot:one",
              coverage: "partial",
              freshness: "fresh",
              verification: "source-only",
              sources: [],
            },
          }),
          { headers: { "Content-Type": "application/json" } },
        ),
    ),
  );
  mount();
  await userEvent.type(
    screen.getByLabelText("Question"),
    "Which driver has the most finishes?",
  );
  await userEvent.click(screen.getByRole("button", { name: "Ask question" }));
  expect(
    await screen.findByText("The optional interpreter is not available."),
  ).toBeInTheDocument();
  expect(screen.queryByLabelText("Question")).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Clear question" }),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Clear question" }));
  expect(await screen.findByRole("textbox", { name: "Question" })).toHaveValue(
    "",
  );
  expect(screen.getByRole("textbox", { name: "Question" })).toHaveFocus();
});

test("failed answers show a concrete rewording suggestion", async () => {
  vi.stubEnv("VITE_ENABLE_QUESTION_LAYER", "true");
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            data: {
              questionResult: {
                status: "unsupported",
                message:
                  "That question is not supported by the archive query layer yet.",
                reasonCode: "QUESTION_INTENT_UNSUPPORTED",
                suggestion:
                  "Try rewording it as: “Which circuit hosted the 2022 Italian Grand Prix?”",
              },
            },
            meta: {
              snapshotId: "snapshot:one",
              coverage: "unavailable",
              freshness: "fresh",
              verification: "unassessed",
              sources: [],
            },
          }),
          { headers: { "Content-Type": "application/json" } },
        ),
    ),
  );
  mount();
  await userEvent.type(
    screen.getByLabelText("Question"),
    "What is the archive's favourite colour?",
  );
  await userEvent.click(screen.getByRole("button", { name: "Ask question" }));
  expect(
    await screen.findByText("Try rewording it", { exact: true }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      "Try rewording it as: “Which circuit hosted the 2022 Italian Grand Prix?”",
    ),
  ).toBeInTheDocument();
});
