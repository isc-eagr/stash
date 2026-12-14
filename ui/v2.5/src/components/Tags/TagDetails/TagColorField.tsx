import React from "react";
import { Button, Form } from "react-bootstrap";
import { FormattedMessage } from "react-intl";

// CUSTOM: picks the tag's marker color; empty is Auto, shown as the color the
// tag gets without one.

// The picker takes "#rrggbb": resolves CSS variables and drops alpha.
function pickerColor(color: string): string {
  const variable = /^var\((--[\w-]+)\)$/.exec(color)?.[1];
  const resolved = variable
    ? getComputedStyle(document.documentElement)
        .getPropertyValue(variable)
        .trim()
    : color;
  return /^#[0-9a-f]{6}/i.test(resolved)
    ? resolved.slice(0, 7).toLowerCase()
    : "#808080";
}

interface ITagColorField {
  value: string;
  autoColor: string;
  onChange: (value: string) => void;
}

export const TagColorField: React.FC<ITagColorField> = ({
  value,
  autoColor,
  onChange,
}) => {
  const shown = pickerColor(value || autoColor);

  return (
    <div className="tag-color-field">
      <Form.Control
        type="color"
        value={shown}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      <code>{shown}</code>
      {value ? (
        <Button variant="secondary" size="sm" onClick={() => onChange("")}>
          <FormattedMessage id="marker_color_auto" />
        </Button>
      ) : (
        <span className="text-muted">
          <FormattedMessage id="marker_color_auto" />
        </span>
      )}
    </div>
  );
};
