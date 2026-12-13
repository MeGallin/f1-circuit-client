import { useEffect, useRef, useState } from "react";
import { ChatCircleTextIcon } from "@phosphor-icons/react";
import { useAskQuestionMutation, useGetEventQuery } from "../api/archiveApi";
import ArchiveQuestionResult from "../components/ArchiveQuestionResult";
import {
  ActionLink,
  Button,
  ErrorState,
  Input,
  PageHeading,
  Panel,
  Select,
  Skeleton,
  SourceNote,
  StatusBadge,
  TextLink,
} from "../components/ui";
import EntityPicker from "../components/EntityPicker";
import { useSearchParams } from "react-router-dom";
import "../styles/questions.css";

const initialContext = {
  year: null,
  eventId: null,
  sessionId: null,
  driverId: null,
  constructorId: null,
};

const questionExamples = [
  "Who won the 2024 British Grand Prix?",
  "How many wins does Lewis Hamilton have?",
  "Which driver has the most first-place finishes?",
  "Which driver has had the most second-place finishes?",
  "Which driver has had the most fifth-place finishes?",
  "Who has the most podium finishes in position 3?",
  "Which constructor scored the most points in 2023?",
  "How many races did Max Verstappen win in 2023?",
  "Who won the 2021 Drivers’ Championship?",
  "Which circuit hosted the 2022 Italian Grand Prix?",
];

function contextFromForm(form, current) {
  const year = String(form.get("year") || "").trim();
  return {
    ...current,
    year: year ? Number(year) : null,
  };
}

function SessionPicker({ eventId, value, onChange }) {
  const event = useGetEventQuery({ eventId }, { skip: !eventId });
  const sessions = event.currentData?.detail?.sessions || [];
  return (
    <Select
      label="Session"
      value={value || ""}
      disabled={!eventId || event.isFetching}
      options={[
        {
          value: "",
          label: !eventId
            ? "Choose an event first"
            : event.isFetching
              ? "Loading sessions…"
              : "Choose session",
        },
        ...sessions.map((session) => ({
          value: session.id,
          label: session.label || session.kind || session.id,
        })),
      ]}
      onChange={(event) => onChange(event.target.value || null)}
    />
  );
}

function QuestionUnavailable() {
  return (
    <Panel title="Ask is not available yet">
      <div className="question-capability" role="status">
        <StatusBadge tone="warning">Unavailable</StatusBadge>
        <p>
          The AI-assisted question route is not enabled in this archive build.
          It will only answer from published archive data when it is available.
        </p>
        <p className="muted">
          Use Explore to find published drivers, constructors, circuits, events
          and seasons with their source and evidence attached.
        </p>
        <div className="question-capability-actions">
          <ActionLink to="/explore">Explore the archive</ActionLink>
        </div>
      </div>
    </Panel>
  );
}

export default function Questions() {
  const [params] = useSearchParams();
  const enabled = import.meta.env.VITE_ENABLE_QUESTION_LAYER !== "false";
  const [context, setContext] = useState(initialContext);
  const [contextLabels, setContextLabels] = useState({});
  const [text, setText] = useState(() => params.get("q") || "");
  const [ask, query] = useAskQuestionMutation();
  const pendingRequest = useRef(null);
  const composer = useRef(null);
  const restoreComposerFocus = useRef(false);
  useEffect(() => () => pendingRequest.current?.abort(), []);
  useEffect(() => {
    if (query.isUninitialized && restoreComposerFocus.current) {
      composer.current?.focus();
      restoreComposerFocus.current = false;
    }
  }, [query.isUninitialized]);
  const request = (body) => {
    pendingRequest.current?.abort();
    pendingRequest.current = ask(body);
    return pendingRequest.current;
  };
  const submit = async (event, selectedContext = context) => {
    event?.preventDefault();
    const form = event ? new FormData(event.currentTarget) : null;
    const nextText = event ? String(form.get("text") || "").trim() : text;
    const nextContext = form ? contextFromForm(form, context) : selectedContext;
    if (!nextText || nextText.length > 500) return;
    setText(nextText);
    setContext(nextContext);
    await request({ text: nextText, context: nextContext });
  };
  const handleChoice = (choice) => {
    setContext(choice.context);
    void request({ text, context: choice.context });
  };
  const clearQuestion = () => {
    pendingRequest.current?.abort();
    pendingRequest.current = null;
    restoreComposerFocus.current = true;
    setText("");
    setContext(initialContext);
    setContextLabels({});
    query.reset();
  };
  return (
    <>
      <PageHeading
        title="Ask the archive"
        icon={ChatCircleTextIcon}
        description={
          enabled
            ? "Ask one question at a time. Include names and dates where relevant. Answers show their sources."
            : "The optional question layer is not enabled. Use the archive’s direct, source-backed journeys instead."
        }
      />
      {!enabled ? (
        <QuestionUnavailable />
      ) : query.isUninitialized ? (
        <Panel title="Write a complete question" icon={ChatCircleTextIcon}>
          <form className="questions-form" onSubmit={submit}>
            <Select
              id="question-example"
              label="Example question"
              defaultValue=""
              options={[
                { value: "", label: "Choose an example question" },
                ...questionExamples.map((example) => ({
                  value: example,
                  label: example,
                })),
              ]}
              onChange={(event) => {
                if (event.target.value) setText(event.target.value);
              }}
            />
            <div className="field questions-form__text">
              <label htmlFor="question-text">Question</label>
              <textarea
                ref={composer}
                id="question-text"
                name="text"
                value={text}
                onChange={(event) => setText(event.target.value)}
                maxLength={500}
                rows={4}
                placeholder="Ask about a race, driver, constructor, circuit, season or session..."
                aria-describedby="question-count"
                required
              />
              <span id="question-count" className="muted" aria-live="polite">
                {text.length}/500 characters
              </span>
            </div>
            <div className="question-form-actions">
              <Button type="submit">Ask question</Button>
            </div>
            <details className="question-context-disclosure">
              <summary className="question-disclosure-summary">
                <span>Add context</span>
                <span className="question-disclosure-meta">
                  Optional
                  <span
                    className="question-disclosure-indicator"
                    aria-hidden="true"
                  />
                </span>
              </summary>
              <fieldset>
                <legend>Optional context</legend>
                <p className="muted">
                  Pin the interpretation to a published season, race, driver,
                  team or session when the wording could mean more than one
                  thing.
                </p>
                <div className="questions-context">
                  <Input
                    label="Season year"
                    name="year"
                    type="number"
                    min="2000"
                    max="2100"
                  />
                  <EntityPicker
                    label="Event"
                    kind="event"
                    value={context.eventId || ""}
                    displayName={contextLabels.event || ""}
                    onChange={(id, item) => {
                      setContext((current) => ({
                        ...current,
                        eventId: id || null,
                        sessionId: null,
                      }));
                      setContextLabels((current) => ({
                        ...current,
                        event: item?.entity?.displayName || "",
                        session: "",
                      }));
                    }}
                  />
                  <SessionPicker
                    eventId={context.eventId}
                    value={context.sessionId}
                    onChange={(id) =>
                      setContext((current) => ({ ...current, sessionId: id }))
                    }
                  />
                  <EntityPicker
                    label="Driver"
                    kind="driver"
                    value={context.driverId || ""}
                    displayName={contextLabels.driver || ""}
                    onChange={(id, item) => {
                      setContext((current) => ({
                        ...current,
                        driverId: id || null,
                      }));
                      setContextLabels((current) => ({
                        ...current,
                        driver: item?.entity?.displayName || "",
                      }));
                    }}
                  />
                  <EntityPicker
                    label="Constructor"
                    kind="constructor"
                    value={context.constructorId || ""}
                    displayName={contextLabels.constructor || ""}
                    onChange={(id, item) => {
                      setContext((current) => ({
                        ...current,
                        constructorId: id || null,
                      }));
                      setContextLabels((current) => ({
                        ...current,
                        constructor: item?.entity?.displayName || "",
                      }));
                    }}
                  />
                </div>
              </fieldset>
            </details>
            <p className="muted question-archive-note">
              Race results cover a rolling 20-season archive.{" "}
              <TextLink
                to={`/calendar${params.get("season") ? `?season=${encodeURIComponent(params.get("season"))}` : ""}`}
              >
                Check available seasons
              </TextLink>
            </p>
          </form>
        </Panel>
      ) : (
        <Panel
          title="Archive result"
          action={
            <Button variant="secondary" onClick={clearQuestion}>
              Clear question
            </Button>
          }
        >
          <div className="question-result-view">
            <div className="question-submitted">
              <span className="question-result-label">Submitted question</span>
              <p className="question-result-question">{text}</p>
            </div>
            <div className="question-output">
              {query.isLoading ? (
                <Skeleton label="Interpreting the published archive" />
              ) : query.isError ? (
                <ErrorState
                  status={query.error?.status}
                  onRetry={() => void request({ text, context })}
                />
              ) : (
                <ArchiveQuestionResult
                  result={query.data?.questionResult}
                  onChoice={handleChoice}
                />
              )}
            </div>
            {text.trim() ? (
              <ActionLink
                variant="quiet"
                to={`/explore?q=${encodeURIComponent(text.trim())}`}
              >
                Browse matching archive items
              </ActionLink>
            ) : null}
            <SourceNote meta={query.data?.meta} />
          </div>
        </Panel>
      )}
      {enabled && (
        <div className="question-secondary-actions">
          <ActionLink to="/explore">Explore the archive</ActionLink>
        </div>
      )}
    </>
  );
}
