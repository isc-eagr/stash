package sqlite

import (
	"context"
	"testing"

	"github.com/jmoiron/sqlx"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/stashapp/stash/pkg/models"
)

func newPlannerDBCustom(t *testing.T) (context.Context, *sqlx.Tx) {
	t.Helper()
	db, err := sqlx.Open(sqlite3Driver, ":memory:?_foreign_keys=on")
	require.NoError(t, err)
	db.SetMaxOpenConns(1)
	t.Cleanup(func() { require.NoError(t, db.Close()) })

	_, err = db.Exec(`CREATE TABLE studios(id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE scenes(id INTEGER PRIMARY KEY);
INSERT INTO studios VALUES (1, 'Beta'), (2, 'alpha'), (3, 'Gamma');
INSERT INTO scenes VALUES (10);` + plannerSchemaCustom)
	require.NoError(t, err)

	tx, err := db.BeginTxx(context.Background(), nil)
	require.NoError(t, err)
	t.Cleanup(func() { _ = tx.Rollback() })
	return context.WithValue(context.Background(), txnKey, tx), tx
}

func plannerStrCustom(s string) *string { return &s }
func plannerIntCustom(i int) *int       { return &i }

func TestPlannerSubscriptionsCustom(t *testing.T) {
	ctx, tx := newPlannerDBCustom(t)

	late, err := PlannerSubscriptionSave(ctx, models.PlannerSubscription{Name: "Late", SubscribedOn: "2026-11-01", CancelBy: plannerStrCustom("2026-12-20")})
	require.NoError(t, err)
	_, err = PlannerSubscriptionSave(ctx, models.PlannerSubscription{Name: "Open", SubscribedOn: "2026-11-02"})
	require.NoError(t, err)
	soon, err := PlannerSubscriptionSave(ctx, models.PlannerSubscription{Name: "Soon", StudioID: plannerIntCustom(1), SubscribedOn: "2026-11-03", CancelBy: plannerStrCustom("2026-12-05")})
	require.NoError(t, err)
	assert.Equal(t, "2026-11-03", soon.SubscribedOn, "dates stay plain strings")
	assert.False(t, soon.CreatedAt.IsZero())

	all, err := PlannerSubscriptions(ctx)
	require.NoError(t, err)
	names := []string{}
	for _, s := range all {
		names = append(names, s.Name)
	}
	assert.Equal(t, []string{"Soon", "Late", "Open"}, names, "nearest cancel-by first, none last")

	late.CancelBy = nil
	updated, err := PlannerSubscriptionSave(ctx, *late)
	require.NoError(t, err)
	assert.Nil(t, updated.CancelBy, "clearing the date stops reminders")

	_, err = PlannerSubscriptionSave(ctx, models.PlannerSubscription{ID: 99, Name: "x", SubscribedOn: "2026-01-01"})
	assert.Error(t, err)

	// Removing a subscription can record its date on the studio's history.
	claimed, err := PlannerReminderClaim(ctx, map[string]string{plannerSubscriptionKey(soon.ID): "a"})
	require.NoError(t, err)
	require.Len(t, claimed, 1)
	require.NoError(t, PlannerSubscriptionDestroy(ctx, soon.ID, plannerStrCustom("2026-11-03")))
	studios, err := PlannerStudios(ctx)
	require.NoError(t, err)
	require.Len(t, studios, 1)
	assert.Equal(t, 1, studios[0].StudioID)
	assert.Equal(t, "2026-11-03", *studios[0].LastSubscribedOn)
	var claims int
	require.NoError(t, tx.Get(&claims, `SELECT COUNT(*) FROM planner_reminder_claims`))
	assert.Zero(t, claims, "deleted subscriptions leave no reminder state")

	// A studio deletion keeps the subscription.
	_, err = tx.Exec(`UPDATE planner_subscriptions SET studio_id = 3 WHERE id = ?`, late.ID)
	require.NoError(t, err)
	_, err = tx.Exec(`DELETE FROM studios WHERE id = 3`)
	require.NoError(t, err)
	all, err = PlannerSubscriptions(ctx)
	require.NoError(t, err)
	assert.Len(t, all, 2)
}

func TestPlannerListItemsCustom(t *testing.T) {
	ctx, _ := newPlannerDBCustom(t)

	first, err := PlannerListItemCreate(ctx, models.PlannerListKindChecklist, "First", nil)
	require.NoError(t, err)
	second, err := PlannerListItemCreate(ctx, models.PlannerListKindChecklist, "Second", nil)
	require.NoError(t, err)
	wish, err := PlannerListItemCreate(ctx, models.PlannerListKindWishlist, "Wish", plannerStrCustom("https://shop.test/a"))
	require.NoError(t, err)
	assert.Equal(t, "https://shop.test/a", *wish.URL)
	wish, err = PlannerListItemUpdate(ctx, wish.ID, nil, nil, nil)
	require.NoError(t, err)
	assert.Equal(t, "https://shop.test/a", *wish.URL, "an omitted link is kept")
	wish, err = PlannerListItemUpdate(ctx, wish.ID, nil, plannerStrCustom(""), nil)
	require.NoError(t, err)
	assert.Nil(t, wish.URL, "a blank link clears it")

	checked := true
	item, err := PlannerListItemUpdate(ctx, first.ID, nil, nil, &checked)
	require.NoError(t, err)
	assert.True(t, item.Checked)
	require.NotNil(t, item.CheckedAt)
	assert.Equal(t, "First", item.Name)

	items, err := PlannerListItems(ctx, models.PlannerListKindChecklist)
	require.NoError(t, err)
	require.Len(t, items, 2, "lists stay separate")
	assert.Equal(t, []int{second.ID, first.ID}, []int{items[0].ID, items[1].ID}, "open items first")

	unchecked := false
	item, err = PlannerListItemUpdate(ctx, first.ID, plannerStrCustom("Renamed"), nil, &unchecked)
	require.NoError(t, err)
	assert.False(t, item.Checked)
	assert.Nil(t, item.CheckedAt)
	assert.Equal(t, "Renamed", item.Name)

	require.NoError(t, PlannerListItemsDestroy(ctx, []int{first.ID, wish.ID}))
	items, err = PlannerListItems(ctx, models.PlannerListKindChecklist)
	require.NoError(t, err)
	assert.Len(t, items, 1)
	items, err = PlannerListItems(ctx, models.PlannerListKindWishlist)
	require.NoError(t, err)
	assert.Empty(t, items)
}

func TestPlannerStudiosCustom(t *testing.T) {
	ctx, tx := newPlannerDBCustom(t)

	beta, err := PlannerStudioSave(ctx, models.PlannerStudio{StudioID: 1, LastSubscribedOn: plannerStrCustom("2025-01-01"), LastSceneID: plannerIntCustom(10)})
	require.NoError(t, err)
	alpha, err := PlannerStudioSave(ctx, models.PlannerStudio{StudioID: 2, Resubscribe: true, LastSceneTitle: plannerStrCustom("Deleted one")})
	require.NoError(t, err)
	_, err = PlannerStudioSave(ctx, models.PlannerStudio{StudioID: 1})
	assert.ErrorIs(t, err, ErrPlannerStudioExists)
	_, err = PlannerStudioSave(ctx, models.PlannerStudio{ID: alpha.ID, StudioID: 1})
	assert.ErrorIs(t, err, ErrPlannerStudioExists, "editing cannot take another record's studio")

	studios, err := PlannerStudios(ctx)
	require.NoError(t, err)
	require.Len(t, studios, 2)
	assert.Equal(t, alpha.ID, studios[0].ID, "resubscribe wishes first")

	_, err = tx.Exec(`DELETE FROM scenes WHERE id = 10`)
	require.NoError(t, err)
	studios, err = PlannerStudios(ctx)
	require.NoError(t, err)
	assert.Nil(t, studios[1].LastSceneID, "a deleted scene unlinks")

	_, err = tx.Exec(`DELETE FROM studios WHERE id = 2`)
	require.NoError(t, err)
	studios, err = PlannerStudios(ctx)
	require.NoError(t, err)
	require.Len(t, studios, 1, "a deleted studio drops its record")

	require.NoError(t, PlannerStudioDestroy(ctx, beta.ID))
	studios, err = PlannerStudios(ctx)
	require.NoError(t, err)
	assert.Empty(t, studios)
}

func TestPlannerSettingsAndClaimsCustom(t *testing.T) {
	ctx, _ := newPlannerDBCustom(t)

	settings, err := PlannerSettingsGet(ctx)
	require.NoError(t, err)
	assert.Nil(t, settings.LastPhysicalBackup)
	settings, err = PlannerSettingsSetLastPhysicalBackup(ctx, plannerStrCustom("2026-01-15"))
	require.NoError(t, err)
	assert.Equal(t, "2026-01-15", *settings.LastPhysicalBackup)
	settings, err = PlannerSettingsSetLastPhysicalBackup(ctx, nil)
	require.NoError(t, err)
	assert.Nil(t, settings.LastPhysicalBackup)

	claimed, err := PlannerReminderClaim(ctx, map[string]string{"backup": "y:1", "subscription:1": "d5"})
	require.NoError(t, err)
	assert.ElementsMatch(t, []string{"backup", "subscription:1"}, claimed)
	claimed, err = PlannerReminderClaim(ctx, map[string]string{"backup": "y:1", "subscription:1": "d4"})
	require.NoError(t, err)
	assert.Equal(t, []string{"subscription:1"}, claimed, "a slot notifies once")
}

// List tables from before item links and manual order get the columns, keeping
// the old order; a second start changes nothing.
func TestPlannerListColumnsUpgradeCustom(t *testing.T) {
	db, err := sqlx.Open(sqlite3Driver, ":memory:")
	require.NoError(t, err)
	db.SetMaxOpenConns(1)
	t.Cleanup(func() { require.NoError(t, db.Close()) })
	_, err = db.Exec(`CREATE TABLE planner_list_items (id INTEGER PRIMARY KEY AUTOINCREMENT, list TEXT NOT NULL, name TEXT NOT NULL,
  checked BOOLEAN NOT NULL DEFAULT 0, checked_at DATETIME, created_at DATETIME NOT NULL);
INSERT INTO planner_list_items (id, list, name, created_at) VALUES (4, 'WISHLIST', 'Kept', CURRENT_TIMESTAMP),
  (5, 'WISHLIST', 'Later', CURRENT_TIMESTAMP);`)
	require.NoError(t, err)

	ctx := context.Background()
	_, err = ensurePlannerListColumnsCustom(ctx, db)
	require.NoError(t, err)
	columns, err := tableColumnsCustom(ctx, db, "planner_list_items")
	require.NoError(t, err)
	assert.Contains(t, columns, "url")
	assert.Contains(t, columns, "position")
	var names []string
	require.NoError(t, db.Select(&names, `SELECT name FROM planner_list_items ORDER BY position, id`))
	assert.Equal(t, []string{"Kept", "Later"}, names)
	_, err = ensurePlannerListColumnsCustom(ctx, db)
	require.NoError(t, err)
}

func TestPlannerListItemsReorderCustom(t *testing.T) {
	ctx, _ := newPlannerDBCustom(t)

	var ids []int
	for _, name := range []string{"A", "B", "C"} {
		item, err := PlannerListItemCreate(ctx, models.PlannerListKindWishlist, name, nil)
		require.NoError(t, err)
		ids = append(ids, item.ID)
	}
	other, err := PlannerListItemCreate(ctx, models.PlannerListKindChecklist, "Other", nil)
	require.NoError(t, err)
	assert.Equal(t, 1, other.Position, "each list numbers its own items")

	require.NoError(t, PlannerListItemsReorder(ctx, []int{ids[2], ids[0], ids[1]}))
	_, err = PlannerListItemCreate(ctx, models.PlannerListKindWishlist, "D", nil)
	require.NoError(t, err)

	names := func() []string {
		items, err := PlannerListItems(ctx, models.PlannerListKindWishlist)
		require.NoError(t, err)
		ret := []string{}
		for _, i := range items {
			ret = append(ret, i.Name)
		}
		return ret
	}
	assert.Equal(t, []string{"C", "A", "B", "D"}, names(), "new items go last")

	checked := true
	_, err = PlannerListItemUpdate(ctx, ids[2], nil, nil, &checked)
	require.NoError(t, err)
	assert.Equal(t, []string{"A", "B", "D", "C"}, names(), "done items follow open ones")
	unchecked := false
	_, err = PlannerListItemUpdate(ctx, ids[2], nil, nil, &unchecked)
	require.NoError(t, err)
	assert.Equal(t, []string{"C", "A", "B", "D"}, names(), "an unchecked item returns to its place")
}
