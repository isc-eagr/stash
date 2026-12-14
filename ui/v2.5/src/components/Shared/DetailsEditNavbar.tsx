import { Button, Dropdown, Modal, SplitButton } from "react-bootstrap";
import React, { useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { useAutoTagTrigger } from "src/hooks/useAutoTagTrigger";
import { ImageInput } from "./ImageInput";
import { AutoTagConfirmDialog } from "./AutoTagConfirmDialog";
import cx from "classnames";
import { OverflowActionsCustom } from "./OverflowActions_custom"; // CUSTOM
import { useDeletionGuard } from "./DeletionGuard"; // CUSTOM
import * as GQL from "src/core/generated-graphql"; // CUSTOM

interface IProps {
  objectName?: string;
  isNew: boolean;
  isEditing: boolean;
  onToggleEdit: () => void;
  onSave: () => void;
  onSaveAndNew?: () => void;
  saveDisabled?: boolean;
  onDelete: () => void;
  onAutoTag?: () => void;
  autoTagDisabled?: boolean;
  onImageChange: (event: React.FormEvent<HTMLInputElement>) => void;
  onBackImageChange?: (event: React.FormEvent<HTMLInputElement>) => void;
  onImageChangeURL?: (url: string) => void;
  onBackImageChangeURL?: (url: string) => void;
  onClearImage?: () => void;
  onClearBackImage?: () => void;
  acceptSVG?: boolean;
  customButtons?: JSX.Element;
  // CUSTOM: Delete and extraActions fill the rest of the row; the ones that
  // do not fit move into a ... menu.
  overflowMenu?: boolean;
  extraActions?: { label: React.ReactNode; onClick: () => void }[];
  // CUSTOM: deletion guard for the delete confirmation.
  deletionGuard?: { entity: GQL.DeletionGuardEntity; id: string };
  classNames?: string;
  children?: JSX.Element | JSX.Element[];
}

export const DetailsEditNavbar: React.FC<IProps> = (props: IProps) => {
  const intl = useIntl();
  const [isDeleteAlertOpen, setIsDeleteAlertOpen] = useState<boolean>(false);
  const [isAutoTagAlertOpen, setIsAutoTagAlertOpen] = useState<boolean>(false);
  // CUSTOM: items with O's can't be deleted; warnings need confirming.
  const deletionGuard = useDeletionGuard(
    props.deletionGuard?.entity,
    props.deletionGuard ? [props.deletionGuard.id] : [],
    isDeleteAlertOpen
  );

  const onAutoTagClick = useAutoTagTrigger(
    () => props.onAutoTag?.(),
    () => setIsAutoTagAlertOpen(true)
  );

  function renderEditButton() {
    if (props.isNew) return;
    return (
      <Button
        variant="primary"
        className="edit"
        onClick={() => props.onToggleEdit()}
      >
        {props.isEditing
          ? intl.formatMessage({ id: "actions.cancel" })
          : intl.formatMessage({ id: "actions.edit" })}
      </Button>
    );
  }

  function renderSaveButton() {
    if (!props.isEditing) return;

    if (props.isNew && props.onSaveAndNew) {
      return (
        <SplitButton
          id="save-split-button"
          variant="success"
          className="save"
          disabled={props.saveDisabled}
          title={intl.formatMessage({ id: "actions.save" })}
          onClick={() => props.onSave()}
        >
          <Dropdown.Item onClick={() => props.onSaveAndNew!()}>
            <FormattedMessage id="actions.save_and_new" />
          </Dropdown.Item>
        </SplitButton>
      );
    }

    return (
      <Button
        variant="success"
        className="save"
        disabled={props.saveDisabled}
        onClick={() => props.onSave()}
      >
        <FormattedMessage id="actions.save" />
      </Button>
    );
  }

  function renderDeleteButton() {
    if (props.isNew || props.isEditing) return;
    // CUSTOM: begin - Delete (after extraActions) fills the row and moves
    // into a ... menu only when the buttons run out of room.
    if (props.overflowMenu) {
      return (
        <OverflowActionsCustom
          menuTitle={intl.formatMessage({ id: "operations" })}
          actions={[
            ...(props.extraActions ?? []).map((item, index) => ({
              key: `more-${index}`,
              ...item,
            })),
            {
              key: "delete",
              label: intl.formatMessage({ id: "actions.delete" }),
              onClick: () => setIsDeleteAlertOpen(true),
              variant: "danger",
            },
          ]}
        />
      );
    }
    // CUSTOM: end
    return (
      <Button
        variant="danger"
        className="delete"
        onClick={() => setIsDeleteAlertOpen(true)}
      >
        <FormattedMessage id="actions.delete" />
      </Button>
    );
  }

  function renderBackImageInput() {
    if (!props.isEditing || !props.onBackImageChange) {
      return;
    }
    return (
      <ImageInput
        isEditing={props.isEditing}
        text={intl.formatMessage({ id: "actions.set_back_image" })}
        onImageChange={props.onBackImageChange}
        onImageURL={props.onBackImageChangeURL}
      />
    );
  }

  function renderAutoTagButton() {
    if (props.isNew || props.isEditing) return;

    if (props.onAutoTag) {
      return (
        <div>
          <Button
            variant="secondary"
            disabled={props.autoTagDisabled}
            onClick={onAutoTagClick}
          >
            <FormattedMessage id="actions.auto_tag" />…
          </Button>
          <AutoTagConfirmDialog
            show={isAutoTagAlertOpen}
            onConfirm={() => {
              setIsAutoTagAlertOpen(false);
              if (props.onAutoTag) {
                props.onAutoTag();
              }
            }}
            onCancel={() => setIsAutoTagAlertOpen(false)}
          />
        </div>
      );
    }
  }

  function renderDeleteAlert() {
    return (
      <Modal show={isDeleteAlertOpen}>
        <Modal.Body>
          <FormattedMessage
            id="dialogs.delete_confirm"
            values={{ entityName: props.objectName }}
          />
          {/* CUSTOM */}
          {deletionGuard.content}
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="danger"
            onClick={props.onDelete}
            disabled={!deletionGuard.canDelete} // CUSTOM
          >
            <FormattedMessage id="actions.delete" />
          </Button>
          <Button
            variant="secondary"
            onClick={() => setIsDeleteAlertOpen(false)}
          >
            <FormattedMessage id="actions.cancel" />
          </Button>
        </Modal.Footer>
      </Modal>
    );
  }

  return (
    <div className={cx("details-edit", props.classNames)}>
      {renderEditButton()}
      <ImageInput
        isEditing={props.isEditing}
        text={
          props.onBackImageChange
            ? intl.formatMessage({ id: "actions.set_front_image" })
            : undefined
        }
        onImageChange={props.onImageChange}
        onImageURL={props.onImageChangeURL}
        acceptSVG={props.acceptSVG ?? false}
      />
      {props.isEditing && props.onClearImage ? (
        <div>
          <Button
            className="mr-2"
            variant="danger"
            onClick={() => props.onClearImage!()}
          >
            {props.onClearBackImage
              ? intl.formatMessage({ id: "actions.clear_front_image" })
              : intl.formatMessage({ id: "actions.clear_image" })}
          </Button>
        </div>
      ) : null}
      {renderBackImageInput()}
      {props.isEditing && props.onClearBackImage ? (
        <div>
          <Button
            className="mr-2"
            variant="danger"
            onClick={() => props.onClearBackImage!()}
          >
            {intl.formatMessage({ id: "actions.clear_back_image" })}
          </Button>
        </div>
      ) : null}
      {renderAutoTagButton()}
      {props.customButtons}
      {renderSaveButton()}
      {renderDeleteButton()}
      {renderDeleteAlert()}
    </div>
  );
};
