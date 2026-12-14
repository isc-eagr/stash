package sqlite

// CUSTOM: Deletion guard. Items with O's can't be deleted; metallic items,
// items with a Gold+ vato, items that are a vato's last item, and scenes with
// a facial need a confirmed warning. See CUSTOM_FEATURES.md.

import (
	"context"
	"fmt"
	"strconv"
	"strings"
)

const (
	DeletionGuardSceneCustom     = "scene"
	DeletionGuardImageCustom     = "image"
	DeletionGuardGalleryCustom   = "gallery"
	DeletionGuardPerformerCustom = "performer"
	DeletionGuardStudioCustom    = "studio"
	DeletionGuardGroupCustom     = "group"
)

// DeletionGuardItemCustom is one item about to be deleted.
type DeletionGuardItemCustom struct {
	ID     int
	Name   string
	OCount int
	// Metallic card tier; empty below Bronze.
	Tier string
	// Gold or Royal Sapphire vatos in the item's cast, by name.
	GoldVatoIDs []int
	// Vatos with no items left once the whole selection is deleted, by name.
	LastVatoIDs []int
	// Facial markers, by the Scene Stats "Total Facials" rule (scenes only).
	FacialCount int
}

type deletionGuardSettingsCustom struct {
	thresholds          metallicRatingThresholds
	performerThresholds metallicRatingThresholds
	overrides           metallicRatingOverrideTags
	facialTagID         int
	secondCameraTagID   int
}

type deletionGuardEntityCustom struct {
	table      string
	tagJoin    string
	tagFK      string
	thresholds string
	name       string
	oCount     string
	// Row source of (item_id, performer_id); empty when the item has no cast.
	cast string
}

const (
	deletionGuardSceneCastCustom = `(SELECT scene_id AS item_id, performer_id FROM performers_scenes
UNION SELECT rel.scene_id, rp.performer_id FROM scene_release_performers rp JOIN scene_releases rel ON rel.id = rp.release_id)`
	deletionGuardImageCastCustom   = `(SELECT image_id AS item_id, performer_id FROM performers_images)`
	deletionGuardGalleryCastCustom = `(SELECT gallery_id AS item_id, performer_id FROM performers_galleries)`
)

func deletionGuardFileNameCustom(table, joinTable, fk string) string {
	return fmt.Sprintf(`(SELECT f.basename FROM %s jf JOIN files f ON f.id = jf.file_id WHERE jf.%s = %s.id ORDER BY jf."primary" DESC LIMIT 1)`, joinTable, fk, table)
}

var deletionGuardEntitiesCustom = map[string]deletionGuardEntityCustom{
	DeletionGuardSceneCustom: {
		table: sceneTable, tagJoin: "scenes_tags", tagFK: "scene_id", thresholds: "scene",
		name:   "COALESCE(NULLIF(scenes.title, ''), " + deletionGuardFileNameCustom(sceneTable, "scenes_files", "scene_id") + ")",
		oCount: sceneTotalOCountSQLCustom("scenes.id"),
		cast:   deletionGuardSceneCastCustom,
	},
	DeletionGuardImageCustom: {
		table: imageTable, tagJoin: "images_tags", tagFK: "image_id", thresholds: "scene",
		name:   "COALESCE(NULLIF(images.title, ''), " + deletionGuardFileNameCustom(imageTable, "images_files", "image_id") + ")",
		oCount: "COALESCE(images.o_counter, 0)",
		cast:   deletionGuardImageCastCustom,
	},
	DeletionGuardGalleryCustom: {
		table: galleryTable, tagJoin: "galleries_tags", tagFK: "gallery_id", thresholds: "scene",
		name: "COALESCE(NULLIF(galleries.title, ''), " + deletionGuardFileNameCustom(galleryTable, "galleries_files", "gallery_id") +
			", (SELECT path FROM folders WHERE folders.id = galleries.folder_id))",
		oCount: `(SELECT COALESCE(SUM(i.o_counter), 0) FROM galleries_images gi JOIN images i ON i.id = gi.image_id
  WHERE gi.gallery_id = galleries.id)`,
		cast: deletionGuardGalleryCastCustom,
	},
	DeletionGuardPerformerCustom: {
		table: performerTable, tagJoin: "performers_tags", tagFK: "performer_id", thresholds: "performer",
		name: "performers.name",
		oCount: `((SELECT COUNT(*) FROM performers_scenes ps JOIN scenes_o_dates sod ON sod.scene_id = ps.scene_id
    WHERE ps.performer_id = performers.id)
  + (SELECT COUNT(*) FROM scene_release_o_dates rod JOIN scene_release_performers rp ON rp.release_id = rod.release_id
    WHERE rp.performer_id = performers.id)
  + (SELECT COALESCE(SUM(i.o_counter), 0) FROM performers_images pi JOIN images i ON i.id = pi.image_id
    WHERE pi.performer_id = performers.id))`,
	},
	DeletionGuardStudioCustom: {
		table: studioTable, tagJoin: "studios_tags", tagFK: "studio_id", thresholds: "scene",
		name: "studios.name",
		oCount: `((SELECT COUNT(*) FROM scenes s JOIN scenes_o_dates sod ON sod.scene_id = s.id WHERE s.studio_id = studios.id)
  + (SELECT COUNT(*) FROM scene_release_o_dates rod JOIN scene_releases rel ON rel.id = rod.release_id
    WHERE rel.studio_id = studios.id)
  + (SELECT COALESCE(SUM(i.o_counter), 0) FROM images i WHERE i.studio_id = studios.id))`,
	},
	DeletionGuardGroupCustom: {
		table: groupTable, tagJoin: "groups_tags", tagFK: "group_id", thresholds: "scene",
		name:   "groups.name",
		oCount: "COALESCE(" + groupTotalOCountSQLCustom() + ", 0)",
	},
}

// DeletionGuardCustom checks the items in ids, in id order, using the
// configured metallic thresholds and override tags.
func DeletionGuardCustom(ctx context.Context, entity string, ids []int) ([]*DeletionGuardItemCustom, error) {
	roleTagIDs := GetRoleTagIDs()
	return deletionGuardCustom(ctx, entity, ids, deletionGuardSettingsCustom{
		thresholds:          getMetallicRatingThresholds(deletionGuardEntitiesCustom[entity].thresholds),
		performerThresholds: getMetallicRatingThresholds("performer"),
		overrides:           getMetallicRatingOverrideTags(),
		facialTagID:         roleTagIDs.FacialTagID,
		secondCameraTagID:   roleTagIDs.SecondCameraTagID,
	})
}

func deletionGuardCustom(ctx context.Context, entity string, ids []int, settings deletionGuardSettingsCustom) ([]*DeletionGuardItemCustom, error) {
	e, ok := deletionGuardEntitiesCustom[entity]
	if !ok {
		return nil, fmt.Errorf("unknown deletion entity %q", entity)
	}
	if len(ids) == 0 {
		return nil, nil
	}
	idList := deletionGuardIDListCustom(ids)

	cfg := metallicRatingFilterConfig{
		primaryTable: e.table, ratingColumn: e.table + ".rating", tagJoinTable: e.tagJoin, tagJoinFK: e.tagFK,
		includeSceneRatingBonuses: e.table == sceneTable, includeSceneGoatMarkers: e.table == sceneTable,
		thresholds: settings.thresholds, overrides: settings.overrides,
	}
	tierSQL, tierArgs := deletionGuardTierCaseCustom(cfg)
	facialSQL := "0"
	if entity == DeletionGuardSceneCustom && settings.facialTagID != 0 {
		facialSQL = "(SELECT COUNT(*) FROM scene_markers dg_fm WHERE dg_fm.scene_id = scenes.id AND " +
			facialCountMarkerConditionCustom("dg_fm", settings.facialTagID, settings.secondCameraTagID) + ")"
	}
	var rows []struct {
		ID          int     `db:"id"`
		Name        *string `db:"name"`
		OCount      int     `db:"o_count"`
		Tier        string  `db:"tier"`
		FacialCount int     `db:"facial_count"`
	}
	query := fmt.Sprintf("SELECT %[1]s.id AS id, %[2]s AS name, %[3]s AS o_count, %[4]s AS tier, %[6]s AS facial_count FROM %[1]s WHERE %[1]s.id IN (%[5]s) ORDER BY %[1]s.id",
		e.table, e.name, e.oCount, tierSQL, idList, facialSQL)
	if err := dbWrapper.Select(ctx, &rows, query, tierArgs...); err != nil {
		return nil, fmt.Errorf("checking %s deletion: %w", entity, err)
	}

	ret := make([]*DeletionGuardItemCustom, len(rows))
	byID := make(map[int]*DeletionGuardItemCustom, len(rows))
	for i, row := range rows {
		item := &DeletionGuardItemCustom{ID: row.ID, OCount: row.OCount, Tier: row.Tier, FacialCount: row.FacialCount}
		if row.Name != nil {
			item.Name = *row.Name
		}
		ret[i] = item
		byID[row.ID] = item
	}
	if e.cast == "" {
		return ret, nil
	}

	performerCfg := metallicRatingFilterConfig{
		primaryTable: performerTable, ratingColumn: performerTable + ".rating",
		tagJoinTable: "performers_tags", tagJoinFK: "performer_id",
		thresholds: settings.performerThresholds, overrides: settings.overrides,
	}
	gold := orClauses(performerCfg.tierClause(metallicTierGold), performerCfg.tierClause(metallicTierRoyalSapphire))
	if err := deletionGuardVatosCustom(ctx, e.cast, idList, gold.sql, gold.args, byID, func(item *DeletionGuardItemCustom, id int) {
		item.GoldVatoIDs = append(item.GoldVatoIDs, id)
	}); err != nil {
		return nil, err
	}

	// A vato's other items: every scene, image and gallery they're in, minus
	// the ones being deleted.
	var others []string
	for _, cast := range []string{deletionGuardSceneCastCustom, deletionGuardImageCastCustom, deletionGuardGalleryCastCustom} {
		clause := "NOT EXISTS (SELECT 1 FROM " + cast + " o WHERE o.performer_id = performers.id"
		if cast == e.cast {
			clause += " AND o.item_id NOT IN (" + idList + ")"
		}
		others = append(others, clause+")")
	}
	if err := deletionGuardVatosCustom(ctx, e.cast, idList, strings.Join(others, " AND "), nil, byID, func(item *DeletionGuardItemCustom, id int) {
		item.LastVatoIDs = append(item.LastVatoIDs, id)
	}); err != nil {
		return nil, err
	}

	return ret, nil
}

// deletionGuardTierCaseCustom names the item's metallic tier, highest first;
// the tier clauses are exclusive, so the order only guards against overlap.
func deletionGuardTierCaseCustom(cfg metallicRatingFilterConfig) (string, []interface{}) {
	sql := "CASE"
	var args []interface{}
	for _, tier := range []string{metallicTierRoyalSapphire, metallicTierGold, metallicTierSilver, metallicTierBronze} {
		clause := cfg.tierClause(tier)
		sql += " WHEN (" + clause.sql + ") THEN '" + tier + "'"
		args = append(args, clause.args...)
	}
	return sql + " ELSE '' END", args
}

func deletionGuardVatosCustom(
	ctx context.Context, cast, idList, where string, args []interface{},
	byID map[int]*DeletionGuardItemCustom, add func(*DeletionGuardItemCustom, int),
) error {
	var rows []struct {
		ItemID      int `db:"item_id"`
		PerformerID int `db:"performer_id"`
	}
	query := "SELECT DISTINCT c.item_id AS item_id, performers.id AS performer_id FROM " + cast +
		" c JOIN performers ON performers.id = c.performer_id WHERE c.item_id IN (" + idList + ") AND (" + where +
		") ORDER BY c.item_id, performers.name COLLATE NOCASE"
	if err := dbWrapper.Select(ctx, &rows, query, args...); err != nil {
		return fmt.Errorf("checking deletion vatos: %w", err)
	}
	for _, row := range rows {
		if item := byID[row.ItemID]; item != nil {
			add(item, row.PerformerID)
		}
	}
	return nil
}

// IDs are ints, so they go inline and bulk deletions never hit SQLite's
// bound-variable limit.
func deletionGuardIDListCustom(ids []int) string {
	parts := make([]string, len(ids))
	for i, id := range ids {
		parts[i] = strconv.Itoa(id)
	}
	return strings.Join(parts, ",")
}
