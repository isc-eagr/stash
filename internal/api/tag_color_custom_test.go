package api

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/stashapp/stash/pkg/models"
)

func TestNormalizeTagColorCustom(t *testing.T) {
	color, err := normalizeTagColorCustom(" #FFcc00 ")
	require.NoError(t, err)
	assert.Equal(t, "#ffcc00", color)

	color, err = normalizeTagColorCustom("")
	require.NoError(t, err)
	assert.Empty(t, color)

	for _, bad := range []string{"red", "#fff", "ffcc00", "#ffcc0g"} {
		_, err := normalizeTagColorCustom(bad)
		assert.Error(t, err, bad)
	}
}

func TestTagColorPartialCustom(t *testing.T) {
	withColor := changesetTranslator{inputMap: map[string]interface{}{"color": ""}}
	without := changesetTranslator{inputMap: map[string]interface{}{}}
	set := "#ABCDEF"
	empty := ""

	got, err := tagColorPartialCustom(&set, withColor)
	require.NoError(t, err)
	assert.Equal(t, models.NewOptionalString("#abcdef"), got)

	got, err = tagColorPartialCustom(&empty, withColor)
	require.NoError(t, err)
	assert.Equal(t, models.NewOptionalStringPtr(nil), got, "empty clears the color")

	got, err = tagColorPartialCustom(&set, without)
	require.NoError(t, err)
	assert.False(t, got.Set, "omitted color is left alone")
}
