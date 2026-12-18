// CUSTOM: Deletion guard shown inside delete dialogs. Items with O's block the
// delete; warnings need "Delete anyway" ticked first.
import React, { useMemo, useState } from "react";
import { Form } from "react-bootstrap";
import {
  faBan,
  faStar,
  faTriangleExclamation,
  faUserMinus,
} from "@fortawesome/free-solid-svg-icons";
import * as GQL from "src/core/generated-graphql";
import { Icon } from "./Icon";
import { LoadingIndicator } from "./LoadingIndicator";
import { VatoPortraitHover } from "./VatoPortraitHover_custom";
import {
  deletionGuardRowsCustom,
  IDeletionGuardRowCustom,
} from "./deletionGuard_custom";

import "./deletionGuard_custom.scss";

const MAX_ROWS = 10;

const GuardList: React.FC<{ rows: IDeletionGuardRowCustom[] }> = ({ rows }) => (
  <ul className="deletion-guard-items">
    {rows.slice(0, MAX_ROWS).map((row) => (
      <li className="deletion-guard-item" key={row.id}>
        <div className="deletion-guard-item-head">
          <span className="deletion-guard-item-name">{row.name}</span>
          {row.reasons.map((reason) => (
            <span
              className={`deletion-guard-chip deletion-guard-chip--${reason.tone.replace("_", "-")}`}
              key={reason.label}
            >
              {reason.label}
            </span>
          ))}
        </div>
        {row.vatoReasons.map((reason) => (
          <div
            className={`deletion-guard-vatos deletion-guard-vatos--${reason.kind}`}
            key={reason.kind}
          >
            <span className="deletion-guard-vatos-label">
              <Icon icon={reason.kind === "gold" ? faStar : faUserMinus} />
              {reason.label}
            </span>
            {reason.vatos.map((vato) => (
              <VatoPortraitHover
                imagePath={vato.image_path}
                key={vato.id}
                name={vato.name}
              >
                <span className="deletion-guard-vato">
                  <img
                    alt=""
                    className="deletion-guard-vato-image"
                    src={vato.image_path ?? ""}
                  />
                  <a
                    href={`/performers/${vato.id}`}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {vato.name}
                  </a>
                </span>
              </VatoPortraitHover>
            ))}
          </div>
        ))}
      </li>
    ))}
    {rows.length > MAX_ROWS && (
      <li className="deletion-guard-more">
        …and {rows.length - MAX_ROWS} more
      </li>
    )}
  </ul>
);

const GuardPanel: React.FC<{
  tone: "blocked" | "warning";
  title: string;
  rows: IDeletionGuardRowCustom[];
  children?: React.ReactNode;
}> = ({ tone, title, rows, children }) => (
  <div className={`deletion-guard deletion-guard--${tone} text-break`}>
    <div className="deletion-guard-title">
      <Icon icon={tone === "blocked" ? faBan : faTriangleExclamation} />
      <span>{title}</span>
      <span className="deletion-guard-count">{rows.length}</span>
    </div>
    <GuardList rows={rows} />
    {children}
  </div>
);

/**
 * Checks the items when `active`; `canDelete` gates the dialog's Delete and
 * `blocked` (items with O's) lets it hide its delete options.
 */
export function useDeletionGuard(
  entity: GQL.DeletionGuardEntity | undefined,
  ids: string[],
  active = true
) {
  const skip = !entity || !active || ids.length === 0;
  const { data, loading, error } = GQL.useDeletionGuardQuery({
    variables: { entity: entity ?? GQL.DeletionGuardEntity.Scene, ids },
    fetchPolicy: "network-only",
    skip,
  });
  // "Delete anyway" resets whenever the selection changes or the dialog reopens.
  const confirmKey = `${active}|${ids.join(",")}`;
  const [confirmedKey, setConfirmedKey] = useState<string>();
  const confirmed = confirmedKey === confirmKey;

  const { blocked, warnings } = useMemo(
    () => deletionGuardRowsCustom(data?.deletionGuard ?? []),
    [data]
  );

  if (!entity) return { content: null, canDelete: true, blocked: false };
  if (skip) return { content: null, canDelete: false, blocked: false };
  if (loading) {
    return {
      content: <LoadingIndicator inline small message="" />,
      canDelete: false,
      blocked: false,
    };
  }
  if (error || !data) {
    return {
      content: (
        <div className="deletion-guard deletion-guard--blocked">
          <div className="deletion-guard-title">
            <Icon icon={faBan} />
            <span>Couldn't check these before deleting</span>
          </div>
          <div className="deletion-guard-error">{error?.message}</div>
        </div>
      ),
      canDelete: false,
      blocked: false,
    };
  }

  const content = (
    <>
      {blocked.length > 0 && (
        <GuardPanel
          rows={blocked}
          title="Can't delete items with O's"
          tone="blocked"
        />
      )}
      {blocked.length === 0 && warnings.length > 0 && (
        <GuardPanel
          rows={warnings}
          title="Check before deleting"
          tone="warning"
        >
          <Form.Check
            className="deletion-guard-confirm"
            id="deletion-guard-confirm"
            checked={confirmed}
            label="Delete anyway"
            onChange={() => setConfirmedKey(confirmed ? undefined : confirmKey)}
          />
        </GuardPanel>
      )}
    </>
  );

  return {
    content,
    canDelete: blocked.length === 0 && (warnings.length === 0 || confirmed),
    blocked: blocked.length > 0,
  };
}
