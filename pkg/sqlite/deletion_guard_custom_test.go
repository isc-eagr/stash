package sqlite

import (
	"context"
	"testing"

	"github.com/jmoiron/sqlx"
	_ "github.com/mattn/go-sqlite3"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func deletionGuardTestDBCustom(t *testing.T) context.Context {
	t.Helper()
	db, err := sqlx.Open("sqlite3", ":memory:")
	require.NoError(t, err)
	t.Cleanup(func() { db.Close() })
	db.SetMaxOpenConns(1)
	_, err = db.Exec(`
CREATE TABLE files (id INTEGER PRIMARY KEY, basename TEXT);
CREATE TABLE folders (id INTEGER PRIMARY KEY, path TEXT);
CREATE TABLE tags_relations (parent_id INTEGER, child_id INTEGER);
CREATE TABLE scenes (id INTEGER PRIMARY KEY, title TEXT, rating INTEGER, studio_id INTEGER);
CREATE TABLE scenes_tags (scene_id INTEGER, tag_id INTEGER);
CREATE TABLE scenes_files (scene_id INTEGER, file_id INTEGER, "primary" BOOLEAN);
CREATE TABLE scenes_o_dates (scene_id INTEGER, o_date TEXT);
CREATE TABLE scene_releases (id INTEGER PRIMARY KEY, scene_id INTEGER, studio_id INTEGER);
CREATE TABLE scene_release_o_dates (release_id INTEGER, o_date TEXT);
CREATE TABLE scene_release_performers (release_id INTEGER, performer_id INTEGER);
CREATE TABLE scene_release_groups (release_id INTEGER, group_id INTEGER);
CREATE TABLE scene_markers (id INTEGER PRIMARY KEY, scene_id INTEGER, primary_tag_id INTEGER);
CREATE TABLE scene_markers_tags (scene_marker_id INTEGER, tag_id INTEGER);
CREATE TABLE rating_bonus_scores (entity_type TEXT, entity_id INTEGER, key TEXT, raw_value REAL);
CREATE TABLE performers (id INTEGER PRIMARY KEY, name TEXT, rating INTEGER);
CREATE TABLE performers_tags (performer_id INTEGER, tag_id INTEGER);
CREATE TABLE performers_scenes (performer_id INTEGER, scene_id INTEGER);
CREATE TABLE images (id INTEGER PRIMARY KEY, title TEXT, rating INTEGER, o_counter INTEGER, studio_id INTEGER);
CREATE TABLE images_tags (image_id INTEGER, tag_id INTEGER);
CREATE TABLE images_files (image_id INTEGER, file_id INTEGER, "primary" BOOLEAN);
CREATE TABLE performers_images (performer_id INTEGER, image_id INTEGER);
CREATE TABLE galleries (id INTEGER PRIMARY KEY, title TEXT, rating INTEGER, folder_id INTEGER);
CREATE TABLE galleries_tags (gallery_id INTEGER, tag_id INTEGER);
CREATE TABLE galleries_files (gallery_id INTEGER, file_id INTEGER, "primary" BOOLEAN);
CREATE TABLE galleries_images (gallery_id INTEGER, image_id INTEGER);
CREATE TABLE performers_galleries (performer_id INTEGER, gallery_id INTEGER);
CREATE TABLE studios (id INTEGER PRIMARY KEY, name TEXT, rating INTEGER);
CREATE TABLE studios_tags (studio_id INTEGER, tag_id INTEGER);
CREATE TABLE groups (id INTEGER PRIMARY KEY, name TEXT, rating INTEGER);
CREATE TABLE groups_tags (group_id INTEGER, tag_id INTEGER);
CREATE TABLE groups_scenes (group_id INTEGER, scene_id INTEGER);

-- Scene 1: Bronze, 2 O's plus 1 release O, a facial, a 2nd-camera facial,
-- Gold vato Ana and unrated Beto (only here, via the release).
-- Scene 2: untitled, no O's, Ana only. Scene 3: Gold by override tag.
INSERT INTO files VALUES (10, 'two.mp4');
INSERT INTO folders VALUES (20, '/pics/folder');
INSERT INTO tags_relations VALUES (900, 901);
INSERT INTO scenes VALUES (1, 'One', 65, 1), (2, '', NULL, NULL), (3, 'Three', NULL, NULL);
INSERT INTO scenes_tags VALUES (3, 503);
INSERT INTO scenes_files VALUES (2, 10, 1);
INSERT INTO scenes_o_dates VALUES (1, '2026-01-01'), (1, NULL);
INSERT INTO scene_releases VALUES (5, 1, 2);
INSERT INTO scene_release_o_dates VALUES (5, '2026-02-01');
INSERT INTO scene_release_performers VALUES (5, 2);
INSERT INTO scene_markers VALUES (1, 1, 901), (2, 1, 900), (3, 2, 1);
INSERT INTO scene_markers_tags VALUES (2, 950);
INSERT INTO performers VALUES (1, 'Ana', 85), (2, 'Beto', NULL), (3, 'Cruz', 65);
INSERT INTO performers_scenes VALUES (1, 1), (1, 2);
INSERT INTO images VALUES (1, NULL, 95, 3, 1);
INSERT INTO images_files VALUES (1, 10, 1);
INSERT INTO performers_images VALUES (3, 1);
INSERT INTO galleries VALUES (1, NULL, NULL, 20);
INSERT INTO galleries_images VALUES (1, 1);
INSERT INTO performers_galleries VALUES (3, 1), (1, 1);
INSERT INTO studios VALUES (1, 'Studio', NULL), (2, 'Release Studio', 90);
INSERT INTO groups VALUES (1, 'Group', 70);
INSERT INTO groups_scenes VALUES (1, 1);
`)
	require.NoError(t, err)

	tx, err := db.BeginTxx(context.Background(), nil)
	require.NoError(t, err)
	t.Cleanup(func() { _ = tx.Rollback() })
	return context.WithValue(context.Background(), txnKey, tx)
}

var deletionGuardTestSettingsCustom = deletionGuardSettingsCustom{
	thresholds:          defaultMetallicRatingThresholds,
	performerThresholds: defaultMetallicRatingThresholds,
	overrides:           metallicRatingOverrideTags{gold: "503"},
	facialTagID:         900,
	secondCameraTagID:   950,
}

func TestDeletionGuardScenesCustom(t *testing.T) {
	ctx := deletionGuardTestDBCustom(t)

	items, err := deletionGuardCustom(ctx, DeletionGuardSceneCustom, []int{3, 1, 2, 99}, deletionGuardTestSettingsCustom)
	require.NoError(t, err)
	require.Len(t, items, 3)

	// Ana is still in the gallery, so only Beto is left without items.
	assert.Equal(t, &DeletionGuardItemCustom{
		ID: 1, Name: "One", OCount: 3, Tier: metallicTierBronze,
		GoldVatoIDs: []int{1}, LastVatoIDs: []int{2}, FacialCount: 1,
	}, items[0])
	assert.Equal(t, &DeletionGuardItemCustom{ID: 2, Name: "two.mp4", GoldVatoIDs: []int{1}}, items[1])
	assert.Equal(t, &DeletionGuardItemCustom{ID: 3, Name: "Three", Tier: metallicTierGold}, items[2])
}

func TestDeletionGuardLastVatoCountsWholeSelectionCustom(t *testing.T) {
	ctx := deletionGuardTestDBCustom(t)

	// Scene 2 alone leaves Ana scene 1.
	items, err := deletionGuardCustom(ctx, DeletionGuardSceneCustom, []int{2}, deletionGuardTestSettingsCustom)
	require.NoError(t, err)
	assert.Empty(t, items[0].LastVatoIDs)

	items, err = deletionGuardCustom(ctx, DeletionGuardGalleryCustom, []int{1}, deletionGuardTestSettingsCustom)
	require.NoError(t, err)
	assert.Equal(t, &DeletionGuardItemCustom{
		ID: 1, Name: "/pics/folder", OCount: 3, GoldVatoIDs: []int{1},
	}, items[0])

	// Cruz keeps the gallery when only the image goes.
	items, err = deletionGuardCustom(ctx, DeletionGuardImageCustom, []int{1}, deletionGuardTestSettingsCustom)
	require.NoError(t, err)
	assert.Equal(t, &DeletionGuardItemCustom{ID: 1, Name: "two.mp4", OCount: 3, Tier: metallicTierRoyalSapphire}, items[0])
}

func TestDeletionGuardCastlessEntitiesCustom(t *testing.T) {
	ctx := deletionGuardTestDBCustom(t)

	performers, err := deletionGuardCustom(ctx, DeletionGuardPerformerCustom, []int{1, 2, 3}, deletionGuardTestSettingsCustom)
	require.NoError(t, err)
	assert.Equal(t, []*DeletionGuardItemCustom{
		{ID: 1, Name: "Ana", OCount: 2, Tier: metallicTierGold},
		{ID: 2, Name: "Beto", OCount: 1},
		{ID: 3, Name: "Cruz", OCount: 3, Tier: metallicTierBronze},
	}, performers)

	studios, err := deletionGuardCustom(ctx, DeletionGuardStudioCustom, []int{1, 2}, deletionGuardTestSettingsCustom)
	require.NoError(t, err)
	assert.Equal(t, []*DeletionGuardItemCustom{
		{ID: 1, Name: "Studio", OCount: 5},
		{ID: 2, Name: "Release Studio", OCount: 1, Tier: metallicTierRoyalSapphire},
	}, studios)

	groups, err := deletionGuardCustom(ctx, DeletionGuardGroupCustom, []int{1}, deletionGuardTestSettingsCustom)
	require.NoError(t, err)
	assert.Equal(t, []*DeletionGuardItemCustom{{ID: 1, Name: "Group", OCount: 2, Tier: metallicTierBronze}}, groups)

	_, err = deletionGuardCustom(ctx, "tag", []int{1}, deletionGuardTestSettingsCustom)
	assert.Error(t, err)
}
