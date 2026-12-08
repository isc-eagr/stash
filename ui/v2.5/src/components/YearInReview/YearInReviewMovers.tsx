// CUSTOM: Year in Review. Studios or tags whose share of the O's grew or
// shrank most against the year before.
import React from "react";
import { Link } from "react-router-dom";
import { getAppLocaleCustom } from "src/utils/appLocale_custom";
import type { IYearInReviewMover } from "./yearInReview_custom";

function percent(value: number) {
  return `${value.toLocaleString(getAppLocaleCustom(), {
    maximumFractionDigits: value > 0 && value < 1 ? 1 : 0,
  })}%`;
}

function points(delta: number) {
  const value = Math.abs(delta).toLocaleString(getAppLocaleCustom(), {
    maximumFractionDigits: 1,
  });
  return `${delta > 0 ? "+" : "−"}${value} pts`;
}

const MoverList: React.FC<{
  title: string;
  movers: IYearInReviewMover[];
  linkFor: (mover: IYearInReviewMover) => string;
}> = ({ title, movers, linkFor }) => (
  <div className="year-review-movers-column">
    <h4>{title}</h4>
    {movers.length === 0 ? (
      <p className="year-review-movers-empty">None</p>
    ) : (
      <ol>
        {movers.map((mover) => (
          <li key={mover.key}>
            <Link
              className="year-review-mover"
              title={`${mover.lastCount.toLocaleString(getAppLocaleCustom())} → ${mover.count.toLocaleString(getAppLocaleCustom())} O's`}
              to={linkFor(mover)}
            >
              <span className="year-review-mover-label">{mover.label}</span>
              <span className="year-review-mover-shares">
                {percent(mover.lastShare)} → {percent(mover.share)}
              </span>
              <span
                className={
                  mover.delta > 0
                    ? "year-review-mover-delta is-up"
                    : "year-review-mover-delta is-down"
                }
              >
                {mover.delta > 0 ? "▲" : "▼"} {points(mover.delta)}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    )}
  </div>
);

export const YearInReviewMovers: React.FC<{
  title: string;
  previousYear: number;
  climbing: IYearInReviewMover[];
  dropping: IYearInReviewMover[];
  linkFor: (mover: IYearInReviewMover) => string;
}> = ({ title, previousYear, climbing, dropping, linkFor }) =>
  climbing.length + dropping.length === 0 ? null : (
    <section className="stats-bar-chart year-review-movers">
      <div className="stats-bar-chart-heading">
        <div className="stats-bar-chart-title">
          <h3>{title}</h3>
          <span className="year-review-movers-note">
            Share of O&apos;s vs {previousYear}
          </span>
        </div>
      </div>
      <div className="year-review-movers-columns">
        <MoverList title="Climbing" movers={climbing} linkFor={linkFor} />
        <MoverList title="Dropping" movers={dropping} linkFor={linkFor} />
      </div>
    </section>
  );
