import useSeasonSearch from "../features/season/useSeasonSearch";
import { SquaresFourIcon } from "@phosphor-icons/react";
import {
  useGetSeasonsQuery,
  useGetSeasonSummaryQuery,
} from "../api/archiveApi";
import {
  selectSeasonOptions,
  runtimeYear,
  selectedSeason,
} from "../features/season/selectors";
import { SeasonAroundRace } from "../features/season/SeasonPanels";
import { SeasonDataRefresh } from "../features/season/SeasonDataRefresh";
import {
  PageHeading,
  Select,
  DataBoundary,
  EmptyState,
  Button,
  SourceNote,
  Panel,
  Skeleton,
  ErrorState,
} from "../components/ui";
import "../styles/overview.css";
import "../design-system/overview-focus.css";
import "../design-system/home-fidelity.css";
import SeasonUnavailable from "../features/season/SeasonUnavailable";
import { SeasonToolbar } from "../components/SeasonToolbar";

function SeasonOverview({ year, seasons, seasonControl }) {
  const query = useGetSeasonSummaryQuery({ year });
  const data =
    query.currentData?.summary?.season?.year === year
      ? query.currentData
      : undefined;
  const summary = data?.summary;
  return (
    <>
      <SeasonDataRefresh
        seasonControl={seasonControl}
        year={year}
        archiveIsFetching={query.isFetching}
        onArchiveRefresh={query.refetch}
      />
      <DataBoundary query={query} empty={query.isSuccess && !summary}>
        {summary?.season.coverage === "unavailable" ? (
          <>
            <SeasonUnavailable year={year} seasons={seasons} imported />
            <SourceNote meta={data.meta} />
          </>
        ) : (
          summary && (
            <>
              <SeasonAroundRace
                key={`season-around-race-${year}`}
                meta={data.meta}
                onSnapshotReset={query.refetch}
                snapshotId={data.meta.snapshotId}
                summary={summary}
              />
            </>
          )
        )}
      </DataBoundary>
    </>
  );
}
export default function Overview() {
  const [params, setParams] = useSeasonSearch();
  const reviewState = import.meta.env.DEV ? params.get("reviewState") : null;
  const simulated =
    import.meta.env.DEV && ["loading", "error", "empty"].includes(reviewState);
  const catalogue = useGetSeasonsQuery(undefined, { skip: simulated });
  const requested = params.get("season");
  const options = selectSeasonOptions(catalogue.currentData);
  const year = selectedSeason(catalogue.currentData?.items, requested);
  const seasonControl = options.length ? (
    <Select
      label="Season"
      value={year ? String(year) : ""}
      onChange={(e) => setParams({ season: e.target.value })}
      options={
        year ? options : [{ value: "", label: "Choose a season" }, ...options]
      }
    />
  ) : null;
  if (simulated)
    return (
      <>
        <PageHeading
          eyebrow="DEVELOPMENT STATE REVIEW"
          title="Season overview"
          description="State simulation only. No race data or actual service failure is represented."
        />
        <Panel title="Overview request state">
          {reviewState === "loading" ? (
            <Skeleton />
          ) : reviewState === "error" ? (
            <ErrorState onRetry={() => setParams({})} />
          ) : (
            <EmptyState />
          )}
          <Button variant="quiet" onClick={() => setParams({})}>
            Return to real data
          </Button>
        </Panel>
      </>
    );
  return (
    <>
      <PageHeading title="Season overview" icon={SquaresFourIcon} />
      <DataBoundary query={catalogue}>
        {catalogue.currentData &&
          (year &&
          catalogue.currentData.items.some((season) => season.year === year) ? (
            <SeasonOverview
              year={year}
              seasons={catalogue.currentData.items}
              seasonControl={seasonControl}
            />
          ) : (
            <>
              {year === runtimeYear() ? (
                <SeasonDataRefresh
                  seasonControl={seasonControl}
                  year={year}
                  archiveIsFetching={catalogue.isFetching}
                  onArchiveRefresh={catalogue.refetch}
                />
              ) : (
                <SeasonToolbar selector={seasonControl} />
              )}
              <Panel title="Season selection">
                <SeasonUnavailable
                  year={year}
                  seasons={catalogue.currentData.items}
                />
              </Panel>
            </>
          ))}
      </DataBoundary>
    </>
  );
}
