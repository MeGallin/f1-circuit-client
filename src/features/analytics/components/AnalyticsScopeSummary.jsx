import { ActionLink, Button } from "../../../components/ui";
import { DriverIdentity } from "../../../components/DriverIdentity";
import { ConstructorIdentity } from "../../../components/ConstructorIdentity";
import { analyticsCount } from "../labels";
import {
  championshipContextValid,
  publishedChampionshipRows,
} from "../championship";
import "../../../design-system/analytics-scope.css";
import "../../../design-system/analytics-density.css";

export default function AnalyticsScopeSummary({
  year,
  championship,
  snapshotId,
  scope,
  stats,
  sessionType,
  description,
  onReset,
  children,
}) {
  const valid = championshipContextValid(championship, year, snapshotId);
  const driver = publishedChampionshipRows(
    championship,
    "drivers",
    year,
    snapshotId,
  ).find((row) => Number(row.rank) === 1);
  const team = publishedChampionshipRows(
    championship,
    "constructors",
    year,
    snapshotId,
  ).find((row) => Number(row.rank) === 1);
  return (
    <section
      className="analytics-scope-summary analytics-scope-body"
      aria-label="Analysis scope and summary"
    >
      <div className="analytics-scope-summary-heading">
        <h2>Championship leaders</h2>
      </div>
      <div className="analytics-scope-summary-values">
        <div className="analytics-scope-leader">
          <small>Driver leader</small>
          <div>
            {driver ? (
              <DriverIdentity
                inline
                stackOnMobile
                presentation="record"
                number={driver.number}
                name={driver.entity?.displayName || "Name not supplied"}
              />
            ) : (
              "Not available"
            )}
          </div>
          <strong className="analytics-scope-leader-score">
            {driver ? `${driver.points} pts` : null}
          </strong>
        </div>
        <div className="analytics-scope-leader">
          <small>Team leader</small>
          <div>
            {team ? (
              <ConstructorIdentity
                constructor={team.entity}
                year={championship.season}
              />
            ) : (
              "Not available"
            )}
          </div>
          <strong className="analytics-scope-leader-score">
            {team ? `${team.points} pts` : null}
          </strong>
        </div>
        <p className="analytics-scope-selected-results">
          <small>Filtered {sessionType} results</small>
          <strong>
            Selected result points: {stats.totalPoints ?? "Not available"}
          </strong>
        </p>
      </div>
      <p className="analytics-scope-summary-caption">
        Season context {year} · Round{" "}
        {valid ? (championship.round ?? "unavailable") : "unavailable"} ·
        unaffected by analysis filters. Selected {sessionType} points are
        separate. Coverage: {scope?.coverage || "unavailable"} ·{" "}
        {scope?.matchingEntries == null
          ? "unknown entries"
          : analyticsCount(
              scope.matchingEntries,
              "published entry",
              "published entries",
            )}{" "}
        ·{" "}
        {scope?.publishedSessions == null
          ? "unknown sessions"
          : analyticsCount(scope.publishedSessions, "published session")}
        .
      </p>
      <div className="analytics-scope-summary-links">
        <ActionLink variant="quiet" to={`/?season=${year}`}>
          Overview
        </ActionLink>
        <ActionLink variant="quiet" to={`/explore?season=${year}`}>
          Explore the archive
        </ActionLink>
      </div>
      {scope?.empty && (
        <p role="status">No published entries for this selection</p>
      )}
      <div className="analytics-scope-summary-actions">
        <details>
          <summary>Scope, coverage and metric definitions</summary>
          <p>{description}</p>
          <p>
            Published championship after round{" "}
            {valid ? championship.round : "unavailable"} is unaffected by
            analysis filters. Selected {sessionType} result points are not
            championship points.
          </p>
          <p>
            Only selected sessions and filters contribute result totals. Other
            sessions and unpublished records are excluded; missing values are
            unavailable, not zero.
          </p>
          {children}
        </details>
        <Button variant="quiet" onClick={onReset}>
          Reset analysis filters
        </Button>
      </div>
    </section>
  );
}
