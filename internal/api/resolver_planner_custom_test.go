package api

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestPlannerSubscriptionInputCustom(t *testing.T) {
	blank, cancel, studio := " ", " 2026-12-09 ", "4"
	s, err := plannerSubscriptionFromInput(PlannerSubscriptionInput{Name: " Site ", SubscribedOn: "2026-12-01", CancelBy: &cancel, StudioID: &studio})
	require.NoError(t, err)
	assert.Equal(t, "Site", s.Name)
	assert.Equal(t, "2026-12-09", *s.CancelBy)
	assert.Equal(t, 4, *s.StudioID)
	assert.Zero(t, s.ID, "no id creates")

	s, err = plannerSubscriptionFromInput(PlannerSubscriptionInput{Name: "Site", SubscribedOn: "2026-12-01", CancelBy: &blank})
	require.NoError(t, err)
	assert.Nil(t, s.CancelBy, "a blank date clears reminders")

	for _, input := range []PlannerSubscriptionInput{
		{Name: " ", SubscribedOn: "2026-12-01"},
		{Name: "Site", SubscribedOn: ""},
		{Name: "Site", SubscribedOn: "12/01/2026"},
		{Name: "Site", SubscribedOn: "2026-12-01", CancelBy: &studio},
	} {
		_, err := plannerSubscriptionFromInput(input)
		assert.ErrorIs(t, err, ErrInput, "%+v", input)
	}
}

func TestPlannerURLCustom(t *testing.T) {
	for in, want := range map[string]string{
		" shop.test/item ":   "https://shop.test/item",
		"http://shop.test/a": "http://shop.test/a",
		"  ":                 "",
	} {
		assert.Equal(t, want, *plannerURL(&in), in)
	}
	assert.Nil(t, plannerURL(nil), "omitted keeps the link")
}

func TestPlannerStudioInputCustom(t *testing.T) {
	scene, title := "10", "Gone"
	s, err := plannerStudioFromInput(PlannerStudioInput{StudioID: "3", LastSceneID: &scene, LastSceneTitle: &title})
	require.NoError(t, err)
	assert.Equal(t, 10, *s.LastSceneID)
	assert.Nil(t, s.LastSceneTitle, "a library scene replaces typed text")

	s, err = plannerStudioFromInput(PlannerStudioInput{StudioID: "3", LastSceneTitle: &title})
	require.NoError(t, err)
	assert.Equal(t, "Gone", *s.LastSceneTitle)

	_, err = plannerStudioFromInput(PlannerStudioInput{StudioID: ""})
	assert.ErrorIs(t, err, ErrInput)
}
