package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	"github.com/jmoiron/sqlx"

	"github.com/stashapp/stash/pkg/models"
)

// CUSTOM: Planner page storage: active subscriptions, checklist and wishlist
// items, studio subscription history, settings, and reminder claims.

// Dates are TEXT so the driver keeps them as plain YYYY-MM-DD strings.
const plannerSchemaCustom = `
CREATE TABLE IF NOT EXISTS planner_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  studio_id INTEGER REFERENCES studios(id) ON DELETE SET NULL,
  subscribed_on TEXT NOT NULL,
  cancel_by TEXT,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
);
CREATE TABLE IF NOT EXISTS planner_list_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  list TEXT NOT NULL,
  name TEXT NOT NULL,
  url TEXT,
  checked BOOLEAN NOT NULL DEFAULT 0,
  checked_at DATETIME,
  created_at DATETIME NOT NULL,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_planner_list_items_list ON planner_list_items(list);
CREATE TABLE IF NOT EXISTS planner_studios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  studio_id INTEGER NOT NULL UNIQUE REFERENCES studios(id) ON DELETE CASCADE,
  last_subscribed_on TEXT,
  resubscribe BOOLEAN NOT NULL DEFAULT 0,
  last_scene_id INTEGER REFERENCES scenes(id) ON DELETE SET NULL,
  last_scene_title TEXT,
  notes TEXT,
  updated_at DATETIME NOT NULL
);
CREATE TABLE IF NOT EXISTS planner_settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
CREATE TABLE IF NOT EXISTS planner_reminder_claims (
  reminder_key TEXT PRIMARY KEY,
  slot TEXT NOT NULL,
  claimed_at DATETIME NOT NULL
);
`

// ensurePlannerListColumnsCustom adds the item link and manual order to list
// tables created before they existed. Position 0 keeps the old id order.
func ensurePlannerListColumnsCustom(ctx context.Context, tx sqlx.ExtContext) ([]string, error) {
	columns, err := tableColumnsCustom(ctx, tx, "planner_list_items")
	if err != nil {
		return nil, err
	}
	for _, c := range []struct{ name, def string }{
		{"url", "url TEXT"},
		{"position", "position INTEGER NOT NULL DEFAULT 0"},
	} {
		if _, ok := columns[c.name]; ok {
			continue
		}
		if _, err := tx.ExecContext(ctx, "ALTER TABLE planner_list_items ADD COLUMN "+c.def); err != nil {
			return nil, err
		}
	}
	return nil, nil
}

const plannerLastPhysicalBackupKey = "last_physical_backup"

// ErrPlannerStudioExists is returned when a studio already has a record.
var ErrPlannerStudioExists = errors.New("studio is already in the list")

func plannerSubscriptionKey(id int) string {
	return fmt.Sprintf("subscription:%d", id)
}

func PlannerSubscriptions(ctx context.Context) ([]*models.PlannerSubscription, error) {
	ret := []*models.PlannerSubscription{}
	err := dbWrapper.Select(ctx, &ret, `SELECT * FROM planner_subscriptions
ORDER BY cancel_by IS NULL, cancel_by, name COLLATE NOCASE`)
	return ret, err
}

func plannerSubscription(ctx context.Context, id int) (*models.PlannerSubscription, error) {
	var ret models.PlannerSubscription
	if err := dbWrapper.Get(ctx, &ret, `SELECT * FROM planner_subscriptions WHERE id = ?`, id); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, fmt.Errorf("subscription %d not found", id)
		}
		return nil, err
	}
	return &ret, nil
}

// PlannerSubscriptionSave creates the subscription when ID is 0.
func PlannerSubscriptionSave(ctx context.Context, s models.PlannerSubscription) (*models.PlannerSubscription, error) {
	now := time.Now()
	if s.ID == 0 {
		res, err := dbWrapper.Exec(ctx, `INSERT INTO planner_subscriptions
(name, studio_id, subscribed_on, cancel_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
			s.Name, s.StudioID, s.SubscribedOn, s.CancelBy, now, now)
		if err != nil {
			return nil, err
		}
		id, err := res.LastInsertId()
		if err != nil {
			return nil, err
		}
		return plannerSubscription(ctx, int(id))
	}
	if _, err := plannerSubscription(ctx, s.ID); err != nil {
		return nil, err
	}
	if _, err := dbWrapper.Exec(ctx, `UPDATE planner_subscriptions
SET name = ?, studio_id = ?, subscribed_on = ?, cancel_by = ?, updated_at = ? WHERE id = ?`,
		s.Name, s.StudioID, s.SubscribedOn, s.CancelBy, now, s.ID); err != nil {
		return nil, err
	}
	return plannerSubscription(ctx, s.ID)
}

// PlannerSubscriptionDestroy deletes the subscription. With
// studioLastSubscribedOn, its studio's history gets that date.
func PlannerSubscriptionDestroy(ctx context.Context, id int, studioLastSubscribedOn *string) error {
	s, err := plannerSubscription(ctx, id)
	if err != nil {
		return err
	}
	if studioLastSubscribedOn != nil && s.StudioID != nil {
		if _, err := dbWrapper.Exec(ctx, `INSERT INTO planner_studios (studio_id, last_subscribed_on, updated_at)
VALUES (?, ?, ?)
ON CONFLICT(studio_id) DO UPDATE SET last_subscribed_on = excluded.last_subscribed_on, updated_at = excluded.updated_at`,
			*s.StudioID, *studioLastSubscribedOn, time.Now()); err != nil {
			return err
		}
	}
	if _, err := dbWrapper.Exec(ctx, `DELETE FROM planner_subscriptions WHERE id = ?`, id); err != nil {
		return err
	}
	return plannerClearClaim(ctx, plannerSubscriptionKey(id))
}

// PlannerListItems lists open items in their manual order, then checked items
// most recently checked first.
func PlannerListItems(ctx context.Context, list models.PlannerListKind) ([]*models.PlannerListItem, error) {
	ret := []*models.PlannerListItem{}
	err := dbWrapper.Select(ctx, &ret, `SELECT * FROM planner_list_items WHERE list = ?
ORDER BY checked, CASE WHEN checked THEN checked_at END DESC, position, id`, list)
	return ret, err
}

func plannerListItem(ctx context.Context, id int) (*models.PlannerListItem, error) {
	var ret models.PlannerListItem
	if err := dbWrapper.Get(ctx, &ret, `SELECT * FROM planner_list_items WHERE id = ?`, id); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, fmt.Errorf("list item %d not found", id)
		}
		return nil, err
	}
	return &ret, nil
}

// PlannerListItemCreate adds the item at the end of its list.
func PlannerListItemCreate(ctx context.Context, list models.PlannerListKind, name string, url *string) (*models.PlannerListItem, error) {
	res, err := dbWrapper.Exec(ctx, `INSERT INTO planner_list_items (list, name, url, created_at, position)
VALUES (?, ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM planner_list_items WHERE list = ?))`, list, name, url, time.Now(), list)
	if err != nil {
		return nil, err
	}
	id, err := res.LastInsertId()
	if err != nil {
		return nil, err
	}
	return plannerListItem(ctx, int(id))
}

// PlannerListItemUpdate changes only the fields given; a blank URL clears it.
func PlannerListItemUpdate(ctx context.Context, id int, name, url *string, checked *bool) (*models.PlannerListItem, error) {
	item, err := plannerListItem(ctx, id)
	if err != nil {
		return nil, err
	}
	if name != nil {
		item.Name = *name
	}
	if url != nil {
		item.URL = url
		if *url == "" {
			item.URL = nil
		}
	}
	if checked != nil && *checked != item.Checked {
		item.Checked = *checked
		item.CheckedAt = nil
		if *checked {
			now := time.Now()
			item.CheckedAt = &now
		}
	}
	if _, err := dbWrapper.Exec(ctx, `UPDATE planner_list_items SET name = ?, url = ?, checked = ?, checked_at = ? WHERE id = ?`,
		item.Name, item.URL, item.Checked, item.CheckedAt, id); err != nil {
		return nil, err
	}
	return plannerListItem(ctx, id)
}

// PlannerListItemsReorder saves the given order of ids.
func PlannerListItemsReorder(ctx context.Context, ids []int) error {
	for i, id := range ids {
		if _, err := dbWrapper.Exec(ctx, `UPDATE planner_list_items SET position = ? WHERE id = ?`, i+1, id); err != nil {
			return err
		}
	}
	return nil
}

func PlannerListItemsDestroy(ctx context.Context, ids []int) error {
	if len(ids) == 0 {
		return nil
	}
	query, args, err := sqlx.In(`DELETE FROM planner_list_items WHERE id IN (?)`, ids)
	if err != nil {
		return err
	}
	_, err = dbWrapper.Exec(ctx, query, args...)
	return err
}

// PlannerStudios lists studio history, resubscribe wishes first, then the
// longest since their last subscription.
func PlannerStudios(ctx context.Context) ([]*models.PlannerStudio, error) {
	ret := []*models.PlannerStudio{}
	err := dbWrapper.Select(ctx, &ret, `SELECT ps.* FROM planner_studios ps
JOIN studios s ON s.id = ps.studio_id
ORDER BY ps.resubscribe DESC, ps.last_subscribed_on IS NULL, ps.last_subscribed_on, s.name COLLATE NOCASE`)
	return ret, err
}

func plannerStudio(ctx context.Context, id int) (*models.PlannerStudio, error) {
	var ret models.PlannerStudio
	if err := dbWrapper.Get(ctx, &ret, `SELECT * FROM planner_studios WHERE id = ?`, id); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, fmt.Errorf("studio record %d not found", id)
		}
		return nil, err
	}
	return &ret, nil
}

// PlannerStudioSave creates the record when ID is 0. A studio has at most one.
func PlannerStudioSave(ctx context.Context, s models.PlannerStudio) (*models.PlannerStudio, error) {
	var other int
	err := dbWrapper.Get(ctx, &other, `SELECT id FROM planner_studios WHERE studio_id = ? AND id <> ?`, s.StudioID, s.ID)
	switch {
	case err == nil:
		return nil, ErrPlannerStudioExists
	case !errors.Is(err, sql.ErrNoRows):
		return nil, err
	}

	now := time.Now()
	if s.ID == 0 {
		res, err := dbWrapper.Exec(ctx, `INSERT INTO planner_studios
(studio_id, last_subscribed_on, resubscribe, last_scene_id, last_scene_title, notes, updated_at)
VALUES (?, ?, ?, ?, ?, ?, ?)`,
			s.StudioID, s.LastSubscribedOn, s.Resubscribe, s.LastSceneID, s.LastSceneTitle, s.Notes, now)
		if err != nil {
			return nil, err
		}
		id, err := res.LastInsertId()
		if err != nil {
			return nil, err
		}
		return plannerStudio(ctx, int(id))
	}
	if _, err := plannerStudio(ctx, s.ID); err != nil {
		return nil, err
	}
	if _, err := dbWrapper.Exec(ctx, `UPDATE planner_studios
SET studio_id = ?, last_subscribed_on = ?, resubscribe = ?, last_scene_id = ?, last_scene_title = ?, notes = ?, updated_at = ?
WHERE id = ?`,
		s.StudioID, s.LastSubscribedOn, s.Resubscribe, s.LastSceneID, s.LastSceneTitle, s.Notes, now, s.ID); err != nil {
		return nil, err
	}
	return plannerStudio(ctx, s.ID)
}

func PlannerStudioDestroy(ctx context.Context, id int) error {
	_, err := dbWrapper.Exec(ctx, `DELETE FROM planner_studios WHERE id = ?`, id)
	return err
}

func PlannerSettingsGet(ctx context.Context) (*models.PlannerSettings, error) {
	var values []sql.NullString
	if err := dbWrapper.Select(ctx, &values, `SELECT value FROM planner_settings WHERE key = ?`, plannerLastPhysicalBackupKey); err != nil {
		return nil, err
	}
	ret := &models.PlannerSettings{}
	if len(values) > 0 && values[0].Valid {
		ret.LastPhysicalBackup = &values[0].String
	}
	return ret, nil
}

// PlannerSettingsSetLastPhysicalBackup sets or clears the date.
func PlannerSettingsSetLastPhysicalBackup(ctx context.Context, date *string) (*models.PlannerSettings, error) {
	if _, err := dbWrapper.Exec(ctx, `INSERT INTO planner_settings (key, value) VALUES (?, ?)
ON CONFLICT(key) DO UPDATE SET value = excluded.value`, plannerLastPhysicalBackupKey, date); err != nil {
		return nil, err
	}
	return PlannerSettingsGet(ctx)
}

// PlannerReminderClaim records each reminder's slot and returns the keys whose
// slot changed, so every slot notifies once across tabs and devices.
func PlannerReminderClaim(ctx context.Context, claims map[string]string) ([]string, error) {
	claimed := []string{}
	now := time.Now()
	for key, slot := range claims {
		res, err := dbWrapper.Exec(ctx, `INSERT INTO planner_reminder_claims (reminder_key, slot, claimed_at) VALUES (?, ?, ?)
ON CONFLICT(reminder_key) DO UPDATE SET slot = excluded.slot, claimed_at = excluded.claimed_at
WHERE planner_reminder_claims.slot <> excluded.slot`, key, slot, now)
		if err != nil {
			return nil, err
		}
		if n, err := res.RowsAffected(); err != nil {
			return nil, err
		} else if n > 0 {
			claimed = append(claimed, key)
		}
	}
	return claimed, nil
}

func plannerClearClaim(ctx context.Context, key string) error {
	_, err := dbWrapper.Exec(ctx, `DELETE FROM planner_reminder_claims WHERE reminder_key = ?`, key)
	return err
}
