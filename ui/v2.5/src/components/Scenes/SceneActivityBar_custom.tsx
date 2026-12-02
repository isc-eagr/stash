import React, { useMemo } from "react";
import cx from "classnames";
import { OverlayTrigger, Tooltip } from "react-bootstrap";
import { faBan, faHand, faStar } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "src/components/Shared/Icon";
import mouthSvg from "src/assets/mouth.svg";
import gaySvg from "src/assets/gay.svg";
import TextUtils from "src/utils/text";
import { useConfigurationContext } from "src/hooks/Config";
import { catalogCardSortHighlightClassCustom } from "../Shared/catalogCardSortHighlight_custom";
import {
  getSceneActivityMetrics,
  SCENE_ACTIVITY_LABELS_CUSTOM,
  type SceneActivityCategory,
  type SceneActivityMetric,
  type SceneActivityScene,
} from "./sceneActivityMetricsData_custom";
import {
  getSceneActivityBarCustom,
  sceneActivityBatteryTitleCustom,
  type SceneActivityBarCustom,
  type SceneActivityBarEndCustom,
} from "./sceneActivityBarData_custom";

// CUSTOM: two-ended activity bar on scene cards and scene details, a split
// bar like the performer versatility bars but in the Sex/Oral/Solo colors:
// each end's piece is sized by its time share and prints its percentage; each
// end keeps its icon and battery.
interface ISceneActivityBarProps {
  sceneId: string;
  bar?: SceneActivityBarCustom;
  activity: SceneActivityMetric[];
  activeSortBy?: string;
  className?: string;
  // Scene cards: a gold battery under each end shows its Outstanding share.
  outstandingBatteries?: boolean;
}

const ActivityIcon: React.FC<{ category: SceneActivityCategory }> = ({
  category,
}) =>
  category === "solo" ? (
    <Icon icon={faHand} className="scene-activity-bar__hand" />
  ) : (
    <img
      className="scene-activity-bar__svg"
      src={category === "sex" ? gaySvg : mouthSvg}
      alt=""
    />
  );

export const SceneActivityBar: React.FC<ISceneActivityBarProps> = ({
  sceneId,
  bar,
  activity,
  activeSortBy,
  className,
  outstandingBatteries = false,
}) => {
  if (!bar) return null;

  // The track and ends without a battery show the activity breakdown; a
  // battery's end shows its Outstanding and negative shares instead.
  const activityTooltip = (
    <Tooltip id={`scene-activity-bar-tooltip-${sceneId}`}>
      {activity.map((metric) => (
        <div key={metric.key}>
          {metric.label}: {metric.percent}% (
          {TextUtils.secondsToTimestamp(metric.duration ?? 0)})
          {metric.outstandingPercent !== undefined && (
            <>
              {" · "}
              <Icon icon={faStar} /> {metric.outstandingPercent}%
            </>
          )}
          {(metric.negativePercent ?? 0) > 0 && (
            <>
              {" · "}
              <Icon icon={faBan} /> {metric.negativePercent}%
            </>
          )}
        </div>
      ))}
    </Tooltip>
  );

  const renderEnd = (
    end: SceneActivityBarEndCustom | undefined,
    side: "left" | "right"
  ) => {
    if (!end) {
      return (
        <OverlayTrigger overlay={activityTooltip} placement="bottom">
          <span className={`scene-activity-bar__end is-${side}`} />
        </OverlayTrigger>
      );
    }

    const icon = (
      <span className="scene-activity-bar__icon">
        <ActivityIcon category={end.key} />
      </span>
    );
    const hasBattery = outstandingBatteries && end.duration > 0;
    const endEl = (
      <span
        className={cx(
          "scene-activity-bar__end",
          `is-${side}`,
          end.dominant && "is-dominant",
          end.duration <= 0 && "is-zero",
          catalogCardSortHighlightClassCustom(
            activeSortBy,
            `${end.key}_activity_percent`
          )
        )}
      >
        {icon}
        {hasBattery && (
          <span className="scene-activity-bar__battery">
            <span
              className="scene-activity-bar__battery-fill"
              style={{ width: `${end.outstandingPercent}%` }}
            />
            {end.negativePercent > 0 && (
              <span
                className="scene-activity-bar__battery-negative"
                style={{ width: `${end.negativePercent}%` }}
              />
            )}
          </span>
        )}
      </span>
    );
    if (!hasBattery) {
      return (
        <OverlayTrigger overlay={activityTooltip} placement="bottom">
          {endEl}
        </OverlayTrigger>
      );
    }
    const batteryTooltip = (
      <Tooltip id={`scene-activity-battery-tooltip-${sceneId}-${side}`}>
        {sceneActivityBatteryTitleCustom(end)}
      </Tooltip>
    );
    return (
      <OverlayTrigger overlay={batteryTooltip} placement="bottom">
        {endEl}
      </OverlayTrigger>
    );
  };

  // An empty end has no piece.
  const renderPiece = (
    end: SceneActivityBarEndCustom | undefined,
    share: number,
    side: "left" | "right"
  ) =>
    end &&
    end.duration > 0 && (
      <span
        className={cx(
          "scene-activity-bar__piece",
          `is-${side}`,
          `is-${end.key}`
        )}
        style={{ flexGrow: share }}
      >
        {end.percent}%
      </span>
    );

  const summary = [bar.left, bar.right]
    .flatMap((end) =>
      end ? [`${SCENE_ACTIVITY_LABELS_CUSTOM[end.key]} ${end.percent}%`] : []
    )
    .join(", ");

  return (
    <div
      aria-label={`Activity: ${summary}`}
      className={cx("scene-activity-bar", className)}
      role="img"
    >
      {renderEnd(bar.left, "left")}
      <OverlayTrigger overlay={activityTooltip} placement="bottom">
        <span className="scene-activity-bar__track">
          {renderPiece(bar.left, 1 - bar.rightShare, "left")}
          {renderPiece(bar.right, bar.rightShare, "right")}
        </span>
      </OverlayTrigger>
      {renderEnd(bar.right, "right")}
    </div>
  );
};

// Scene details compute the bar from the scene; cards reuse their metrics.
export const SceneDetailActivityBar: React.FC<{
  scene: SceneActivityScene;
}> = ({ scene }) => {
  const { configuration } = useConfigurationContext();
  const roleTagIds = configuration?.ui?.roleTagIds;
  const metrics = useMemo(
    () => getSceneActivityMetrics(scene, roleTagIds ?? {}),
    [roleTagIds, scene]
  );

  return (
    <SceneActivityBar
      activity={metrics?.activity ?? []}
      bar={getSceneActivityBarCustom(metrics)}
      className="scene-activity-bar--detail"
      outstandingBatteries
      sceneId={scene.id}
    />
  );
};
