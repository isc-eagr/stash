// CUSTOM: Deletion guard shown inside delete dialogs. Items with O's block the
// delete; warnings need "Delete anyway" ticked first.
import React, { useMemo, useState } from "react";
import { Form } from "react-bootstrap";
import * as GQL from "src/core/generated-graphql";
import { LoadingIndicator } from "./LoadingIndicator";
import { VatoPortraitHover } from "./VatoPortraitHover_custom";
import {
  deletionGuardRowsCustom,
  IDeletionGuardRowCustom,
} from "./deletionGuard_custom";

import "./deletionGuard_custom.scss";

const MAX_ROWS = 10;

const GuardList: React.FC<{ rows: IDeletionGuardRowCustom[] }> = ({ rows }) => (
  <ul className="mb-0">
    {rows.slice(0, MAX_ROWS).map((row) => (
      <li key={row.id}>
        {row.name}
        {row.reasons.length > 0 && ` (${row.reasons.join(" · ")})`}
        {row.vatoReasons.map((reason) => (
          <div className="deletion-guard-vatos" key={reason.label}>
            <span>{reason.label}:</span>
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
                  {vato.name}
                </span>
              </VatoPortraitHover>
            ))}
          </div>
        ))}
      </li>
    ))}
    {rows.length > MAX_ROWS && <li>…and {rows.length - MAX_ROWS} more</li>}
  </ul>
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
        <div className="alert alert-danger">
          Couldn't check these before deleting: {error?.message}
        </div>
      ),
      canDelete: false,
      blocked: false,
    };
  }

  const content = (
    <>
      {blocked.length > 0 && (
        <div className="alert alert-danger text-break">
          <p className="font-weight-bold">Can't delete items with O's:</p>
          <GuardList rows={blocked} />
        </div>
      )}
      {blocked.length === 0 && warnings.length > 0 && (
        <div className="alert alert-warning text-break">
          <p className="font-weight-bold">Check before deleting:</p>
          <GuardList rows={warnings} />
          <Form.Check
            className="mt-2"
            id="deletion-guard-confirm"
            checked={confirmed}
            label="Delete anyway"
            onChange={() => setConfirmedKey(confirmed ? undefined : confirmKey)}
          />
        </div>
      )}
    </>
  );

  return {
    content,
    canDelete: blocked.length === 0 && (warnings.length === 0 || confirmed),
    blocked: blocked.length > 0,
  };
}
