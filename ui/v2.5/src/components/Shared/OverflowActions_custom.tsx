import React, { useLayoutEffect, useRef, useState } from "react";
import { Button, Dropdown } from "react-bootstrap";
import { faEllipsisH } from "@fortawesome/free-solid-svg-icons";
import { Icon } from "./Icon";
import "./overflowActions_custom.scss";
import { countFittingActionsCustom } from "./overflowActionsFit_custom";

export interface IOverflowActionCustom {
  key: string;
  label: React.ReactNode;
  onClick: () => void;
  variant?: string;
}

// CUSTOM: a row of buttons that fills the space it has; the ones at the end
// that do not fit move into a ... menu.
export const OverflowActionsCustom: React.FC<{
  actions: IOverflowActionCustom[];
  menuTitle: string;
}> = ({ actions, menuTitle }) => {
  const rowRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(actions.length);

  useLayoutEffect(() => {
    const row = rowRef.current;
    const measure = measureRef.current;
    if (!row || !measure) return;

    const update = () => {
      const gap = Number.parseFloat(getComputedStyle(row).columnGap) || 0;
      const items = Array.from(measure.children) as HTMLElement[];
      const toggle = items.pop();
      const widths = items.map((item) => item.offsetWidth + gap);
      setVisibleCount(
        countFittingActionsCustom(
          row.clientWidth + gap,
          widths,
          (toggle?.offsetWidth ?? 0) + gap
        )
      );
    };

    update();
    const observer = new ResizeObserver(update);
    // The measured copy resizes when the buttons change.
    observer.observe(row);
    observer.observe(measure);
    return () => observer.disconnect();
  }, []);

  const renderButton = (action: IOverflowActionCustom) => (
    <Button
      key={action.key}
      variant={action.variant ?? "secondary"}
      onClick={action.onClick}
    >
      {action.label}
    </Button>
  );

  const hidden = actions.slice(visibleCount);

  return (
    <div className="overflow-actions-custom" ref={rowRef}>
      <div
        aria-hidden
        className="overflow-actions-custom__measure"
        ref={measureRef}
      >
        {actions.map(renderButton)}
        <Button variant="secondary" tabIndex={-1}>
          <Icon icon={faEllipsisH} />
        </Button>
      </div>
      {actions.slice(0, visibleCount).map(renderButton)}
      {hidden.length > 0 && (
        <Dropdown className="overflow-actions-custom__more">
          <Dropdown.Toggle variant="secondary" title={menuTitle}>
            <Icon icon={faEllipsisH} />
          </Dropdown.Toggle>
          <Dropdown.Menu className="bg-secondary text-white">
            {hidden.map((action) => (
              <Dropdown.Item
                className="bg-secondary text-white"
                key={action.key}
                onClick={action.onClick}
              >
                {action.label}
              </Dropdown.Item>
            ))}
          </Dropdown.Menu>
        </Dropdown>
      )}
    </div>
  );
};
