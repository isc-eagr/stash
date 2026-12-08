package api

import (
	"database/sql"
	"testing"

	_ "github.com/mattn/go-sqlite3"
	"github.com/stretchr/testify/require"
)

// Noon UTC keeps every date on the same local day in any test time zone.
func openYearInReviewDBCustom(t *testing.T) *sql.DB {
	t.Helper()
	db, err := sql.Open("sqlite3", ":memory:")
	require.NoError(t, err)
	t.Cleanup(func() { require.NoError(t, db.Close()) })

	_, err = db.Exec(`
CREATE TABLE studios (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE scenes (id INTEGER PRIMARY KEY, studio_id INTEGER, date TEXT, created_at DATETIME);
CREATE TABLE scene_releases (id INTEGER PRIMARY KEY, scene_id INTEGER, date TEXT);
CREATE TABLE scenes_files (scene_id INTEGER, file_id INTEGER);
CREATE TABLE video_files (file_id INTEGER, duration REAL);
CREATE TABLE performers (id INTEGER PRIMARY KEY, name TEXT, image_blob TEXT, rating INTEGER, created_at DATETIME);
CREATE TABLE performers_scenes (performer_id INTEGER, scene_id INTEGER);
INSERT INTO studios VALUES (1, 'Bravo'), (2, 'alpha');
INSERT INTO scenes VALUES
  (1, 1, '2025-01-10', '2025-01-15T12:00:00Z'),
  (2, 1, '2020-05-01', '2025-03-15T12:00:00Z'),
  (3, 2, NULL, '2025-03-16T12:00:00Z'),
  (4, NULL, '2025-12-31', '2024-06-15T12:00:00Z'),
  -- Released 2026 on the scene, but a 2025 release makes 2025 effective.
  (5, 2, '2026-02-01', '2023-01-15T12:00:00Z');
INSERT INTO scene_releases VALUES (1, 5, '2025-07-04');
-- Scene 1 has two files: the longest counts.
INSERT INTO scenes_files VALUES (1, 10), (1, 11), (2, 12);
INSERT INTO video_files VALUES (10, 100), (11, 300), (12, 50);
INSERT INTO performers VALUES
  (10, 'Uno', NULL, 80, '2025-02-15T12:00:00Z'),
  (20, 'Dos', 'abc', NULL, '2025-02-16T12:00:00Z'),
  (30, 'Tres', NULL, NULL, '2024-02-15T12:00:00Z');
INSERT INTO performers_scenes VALUES (20, 1), (20, 2), (10, 1), (30, 1);
`)
	require.NoError(t, err)
	return db
}

func queryRowsCustom(t *testing.T, db *sql.DB, query string, args ...interface{}) [][]interface{} {
	t.Helper()
	rows, err := db.Query(query, args...)
	require.NoError(t, err)
	defer rows.Close()
	columns, err := rows.Columns()
	require.NoError(t, err)
	var ret [][]interface{}
	for rows.Next() {
		values := make([]interface{}, len(columns))
		pointers := make([]interface{}, len(columns))
		for i := range values {
			pointers[i] = &values[i]
		}
		require.NoError(t, rows.Scan(pointers...))
		ret = append(ret, values)
	}
	require.NoError(t, rows.Err())
	return ret
}

func TestYearInReviewScenesAddedCustom(t *testing.T) {
	db := openYearInReviewDBCustom(t)
	bounds, err := yearInReviewBoundsCustom(2025)
	require.NoError(t, err)

	got := summarizeYearInReviewScenesCustom(queryRowsCustom(t, db, yearInReviewScenesQueryCustom(yearInReviewAddedDateCustom), bounds...))
	require.Equal(t, []int{1, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0}, got.ByMonth)
	require.Equal(t, 350.0, got.Duration)
	require.Equal(t, 0, got.UnknownStudioCount)
	require.Len(t, got.Studios, 2)
	require.Equal(t, YearInReviewStudioCount{StudioID: "1", StudioName: "Bravo", Count: 2}, *got.Studios[0])
	require.Equal(t, YearInReviewStudioCount{StudioID: "2", StudioName: "alpha", Count: 1}, *got.Studios[1])
}

func TestYearInReviewScenesReleasedUsesEffectiveDateCustom(t *testing.T) {
	db := openYearInReviewDBCustom(t)
	bounds, err := yearInReviewBoundsCustom(2025)
	require.NoError(t, err)

	got := summarizeYearInReviewScenesCustom(queryRowsCustom(t, db, yearInReviewScenesQueryCustom(yearInReviewReleasedDateCustom()), bounds...))
	require.Equal(t, []int{1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1}, got.ByMonth)
	require.Equal(t, 300.0, got.Duration)
	require.Equal(t, 1, got.UnknownStudioCount)
	require.Len(t, got.Studios, 2)
	// Ties sort by name, ignoring case.
	require.Equal(t, "alpha", got.Studios[0].StudioName)
	require.Equal(t, "Bravo", got.Studios[1].StudioName)
}

func TestYearInReviewVatosAddedCustom(t *testing.T) {
	db := openYearInReviewDBCustom(t)
	bounds, err := yearInReviewBoundsCustom(2025)
	require.NoError(t, err)

	rows := queryRowsCustom(t, db, yearInReviewVatosQueryCustom, bounds...)
	require.Len(t, rows, 2)
	// Most scenes first; Tres was added in 2024.
	require.Equal(t, "Dos", customStringValue(rows[0][1]))
	require.Equal(t, 1, customIntValue(rows[0][2]))
	require.Equal(t, 2, customIntValue(rows[0][4]))
	require.Equal(t, 2, customIntValue(rows[0][5]))
	require.Equal(t, "Uno", customStringValue(rows[1][1]))
	require.Equal(t, 0, customIntValue(rows[1][2]))
	require.Equal(t, 1, customIntValue(rows[1][5]))
}

func TestYearInReviewLibraryYearsCustom(t *testing.T) {
	db := openYearInReviewDBCustom(t)
	rows := queryRowsCustom(t, db, yearInReviewLibraryYearsQueryCustom)
	var years []int
	for _, row := range rows {
		years = append(years, customIntValue(row[0]))
	}
	require.Equal(t, []int{2023, 2024, 2025}, years)
}

func TestYearInReviewBoundsCustom(t *testing.T) {
	bounds, err := yearInReviewBoundsCustom(2025)
	require.NoError(t, err)
	require.Equal(t, []interface{}{"2025-01-01", "2025-12-31"}, bounds)
	_, err = yearInReviewBoundsCustom(0)
	require.Error(t, err)
}
