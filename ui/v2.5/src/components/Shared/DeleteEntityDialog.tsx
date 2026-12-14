import { runDeletionCustom } from "src/components/Shared/deletion_custom"; // CUSTOM
import { useDeletionGuard } from "src/components/Shared/DeletionGuard"; // CUSTOM
import * as GQL from "src/core/generated-graphql"; // CUSTOM
import React, { useState } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { FetchResult } from "@apollo/client";

import { ModalComponent } from "./Modal";
import { useToast } from "src/hooks/Toast";
import { faTrashAlt } from "@fortawesome/free-solid-svg-icons";

interface IDeletionEntity {
  id: string;
  name?: string | null;
}

type DestroyMutation = (input: {
  ids: string[];
}) => [() => Promise<FetchResult>, unknown];

interface IDeleteEntityDialogProps {
  selected: IDeletionEntity[];
  onClose: (confirmed: boolean) => void;
  singularEntity: string;
  pluralEntity: string;
  destroyMutation: DestroyMutation;
  onDeleted?: () => void;
  deletionGuardEntity?: GQL.DeletionGuardEntity; // CUSTOM
}

const messages = defineMessages({
  deleteHeader: {
    id: "dialogs.delete_object_title",
  },
  deleteToast: {
    id: "toast.delete_past_tense",
  },
  deleteMessage: {
    id: "dialogs.delete_object_desc",
  },
  overflowMessage: {
    id: "dialogs.delete_object_overflow",
  },
});

export const DeleteEntityDialog: React.FC<IDeleteEntityDialogProps> = ({
  selected,
  onClose,
  singularEntity,
  pluralEntity,
  destroyMutation,
  onDeleted,
  deletionGuardEntity, // CUSTOM
}) => {
  const intl = useIntl();
  const Toast = useToast();
  const [deleteEntities] = destroyMutation({ ids: selected.map((p) => p.id) });
  const count = selected.length;
  // CUSTOM: items with O's can't be deleted; warnings need confirming.
  const deletionGuard = useDeletionGuard(
    deletionGuardEntity,
    selected.map((s) => s.id)
  );

  // Network state
  const [isDeleting, setIsDeleting] = useState(false);

  // CUSTOM: share success/failure and retry behavior across all deletion dialogs.
  function onDelete() {
    return runDeletionCustom({
      action: () => deleteEntities(),
      onSuccess: () => {
        onDeleted?.();
        Toast.success(
          intl.formatMessage(messages.deleteToast, {
            count,
            singularEntity,
            pluralEntity,
          })
        );
      },
      onError: Toast.error,
      setRunning: setIsDeleting,
      onApplied: onClose,
    });
  }
  // CUSTOM: end

  return (
    <ModalComponent
      show
      icon={faTrashAlt}
      header={intl.formatMessage(messages.deleteHeader, {
        count,
        singularEntity,
        pluralEntity,
      })}
      accept={{
        variant: "danger",
        onClick: onDelete,
        text: intl.formatMessage({ id: "actions.delete" }),
      }}
      cancel={{
        onClick: () => onClose(false),
        text: intl.formatMessage({ id: "actions.cancel" }),
        variant: "secondary",
      }}
      isRunning={isDeleting}
      disabled={!deletionGuard.canDelete} // CUSTOM
    >
      <p>
        <FormattedMessage
          values={{ count, singularEntity, pluralEntity }}
          {...messages.deleteMessage}
        />
      </p>
      <ul>
        {selected.slice(0, 10).map((s) => (
          <li key={s.name}>{s.name}</li>
        ))}
        {selected.length > 10 && (
          <FormattedMessage
            values={{
              count: selected.length - 10,
              singularEntity,
              pluralEntity,
            }}
            {...messages.overflowMessage}
          />
        )}
      </ul>
      {/* CUSTOM */}
      {deletionGuard.content}
    </ModalComponent>
  );
};
