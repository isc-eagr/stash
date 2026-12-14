package api

import (
	"fmt"
	"regexp"
	"strings"

	"github.com/stashapp/stash/pkg/models"
)

// CUSTOM: tag marker colors are stored as lowercase "#rrggbb"; empty clears.

var tagColorPatternCustom = regexp.MustCompile(`^#[0-9a-f]{6}$`)

func normalizeTagColorCustom(color string) (string, error) {
	color = strings.ToLower(strings.TrimSpace(color))
	if color != "" && !tagColorPatternCustom.MatchString(color) {
		return "", fmt.Errorf("tag color must look like #rrggbb: %q", color)
	}
	return color, nil
}

func tagColorPartialCustom(color *string, translator changesetTranslator) (models.OptionalString, error) {
	ret := translator.optionalString(color, "color")
	if !ret.Set || ret.Null {
		return ret, nil
	}
	normalized, err := normalizeTagColorCustom(ret.Value)
	if err != nil {
		return ret, err
	}
	if normalized == "" {
		return models.NewOptionalStringPtr(nil), nil
	}
	ret.Value = normalized
	return ret, nil
}
