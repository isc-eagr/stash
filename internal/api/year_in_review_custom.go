package api

// CUSTOM: Year in Review library numbers. Scenes added (local date added),
// scenes released (effective release date), and vatos added in one year.

import (
	"context"
	"fmt"
	"sort"
	"strconv"
	"strings"

	"github.com/stashapp/stash/internal/manager"
	"github.com/stashapp/stash/pkg/sqlite"
)

const (
	yearInReviewAddedDateCustom = "date(s.created_at, 'localtime')"
	yearInReviewVatoDateCustom  = "date(p.created_at, 'localtime')"
)

func yearInReviewReleasedDateCustom() string {
	return "date(" + sqlite.EffectiveSceneDateSQLCustom("s") + ")"
}

// yearInReviewBoundsCustom returns the year's first and last day.
func yearInReviewBoundsCustom(year int) ([]interface{}, error) {
	if year < 1 || year > 9999 {
		return nil, fmt.Errorf("invalid year: %d", year)
	}
	return []interface{}{fmt.Sprintf("%04d-01-01", year), fmt.Sprintf("%04d-12-31", year)}, nil
}

// yearInReviewScenesQueryCustom lists every scene whose date falls in the
// year with its month, studio, and longest file duration.
func yearInReviewScenesQueryCustom(dateExpr string) string {
	return `
SELECT CAST(strftime('%m', ` + dateExpr + `) AS INTEGER) AS month,
  s.studio_id,
  COALESCE(st.name, ''),
  COALESCE((
    SELECT MAX(vf.duration)
    FROM scenes_files sf
    JOIN video_files vf ON vf.file_id = sf.file_id
    WHERE sf.scene_id = s.id
  ), 0)
FROM scenes s
LEFT JOIN studios st ON st.id = s.studio_id
WHERE ` + dateExpr + ` >= date(?) AND ` + dateExpr + ` <= date(?)`
}

// summarizeYearInReviewScenesCustom folds the scene rows into month counts,
// total duration, and studio counts (most scenes first).
func summarizeYearInReviewScenesCustom(rows [][]interface{}) *YearInReviewScenes {
	ret := &YearInReviewScenes{ByMonth: make([]int, 12), Studios: []*YearInReviewStudioCount{}}
	studios := map[string]*YearInReviewStudioCount{}
	for _, row := range rows {
		if len(row) < 4 {
			continue
		}
		if month := customIntValue(row[0]); month >= 1 && month <= 12 {
			ret.ByMonth[month-1]++
		}
		ret.Duration += sceneStatsFloatValue(row[3])
		if row[1] == nil {
			ret.UnknownStudioCount++
			continue
		}
		id := strconv.Itoa(customIntValue(row[1]))
		studio := studios[id]
		if studio == nil {
			studio = &YearInReviewStudioCount{StudioID: id, StudioName: customStringValue(row[2])}
			studios[id] = studio
			ret.Studios = append(ret.Studios, studio)
		}
		studio.Count++
	}
	sort.SliceStable(ret.Studios, func(i, j int) bool {
		a, b := ret.Studios[i], ret.Studios[j]
		if a.Count != b.Count {
			return a.Count > b.Count
		}
		return strings.ToLower(a.StudioName) < strings.ToLower(b.StudioName)
	})
	return ret
}

const yearInReviewVatosQueryCustom = `
SELECT p.id, p.name,
  CASE WHEN p.image_blob IS NULL OR TRIM(p.image_blob) = '' THEN 0 ELSE 1 END,
  p.rating,
  CAST(strftime('%m', ` + yearInReviewVatoDateCustom + `) AS INTEGER),
  (SELECT COUNT(*) FROM performers_scenes ps WHERE ps.performer_id = p.id) AS scene_count
FROM performers p
WHERE ` + yearInReviewVatoDateCustom + ` >= date(?) AND ` + yearInReviewVatoDateCustom + ` <= date(?)
ORDER BY scene_count DESC, p.name COLLATE NOCASE ASC, p.id ASC`

const yearInReviewLibraryYearsQueryCustom = `
SELECT DISTINCT CAST(strftime('%Y', s.created_at, 'localtime') AS INTEGER) AS year
FROM scenes s
WHERE s.created_at IS NOT NULL
ORDER BY year`

// YearInReviewLibrary returns the scenes added and released, and the vatos
// added, in one calendar year.
func (r *queryResolver) YearInReviewLibrary(ctx context.Context, year int) (ret *YearInReviewLibrary, err error) {
	bounds, err := yearInReviewBoundsCustom(year)
	if err != nil {
		return nil, err
	}

	baseURL, _ := ctx.Value(BaseURLCtxKey).(string)
	if err := r.withReadTxn(ctx, func(ctx context.Context) error {
		db := manager.GetInstance().Database
		out := &YearInReviewLibrary{VatosAddedByMonth: make([]int, 12), NewVatos: []*YearInReviewVato{}}

		_, added, err := db.QuerySQL(ctx, yearInReviewScenesQueryCustom(yearInReviewAddedDateCustom), bounds)
		if err != nil {
			return err
		}
		out.Added = summarizeYearInReviewScenesCustom(added)

		_, released, err := db.QuerySQL(ctx, yearInReviewScenesQueryCustom(yearInReviewReleasedDateCustom()), bounds)
		if err != nil {
			return err
		}
		out.Released = summarizeYearInReviewScenesCustom(released)

		_, vatos, err := db.QuerySQL(ctx, yearInReviewVatosQueryCustom, bounds)
		if err != nil {
			return err
		}
		for _, row := range vatos {
			if len(row) < 6 {
				continue
			}
			if month := customIntValue(row[4]); month >= 1 && month <= 12 {
				out.VatosAddedByMonth[month-1]++
			}
			id := customIntValue(row[0])
			out.NewVatos = append(out.NewVatos, &YearInReviewVato{
				PerformerID: strconv.Itoa(id),
				Name:        customStringValue(row[1]),
				ImagePath:   vatoStatsImagePath(baseURL, id, customIntValue(row[2]) != 0),
				Rating100:   vatoStatsIntPtrValue(row[3]),
				SceneCount:  customIntValue(row[5]),
			})
		}

		ret = out
		return nil
	}); err != nil {
		return nil, err
	}
	return ret, nil
}

// YearInReviewLibraryYears returns the years with scenes added, oldest first.
func (r *queryResolver) YearInReviewLibraryYears(ctx context.Context) (ret []int, err error) {
	ret = []int{}
	if err := r.withReadTxn(ctx, func(ctx context.Context) error {
		_, rows, err := manager.GetInstance().Database.QuerySQL(ctx, yearInReviewLibraryYearsQueryCustom, nil)
		if err != nil {
			return err
		}
		for _, row := range rows {
			if len(row) > 0 && row[0] != nil {
				if year := customIntValue(row[0]); year > 0 {
					ret = append(ret, year)
				}
			}
		}
		return nil
	}); err != nil {
		return nil, err
	}
	return ret, nil
}
