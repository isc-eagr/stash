package api

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/stashapp/stash/internal/api/loaders"
	"github.com/stashapp/stash/pkg/models"
	"github.com/stashapp/stash/pkg/sqlite"
)

// CUSTOM: Planner page queries and mutations.

type plannerSubscriptionResolver struct{ *Resolver }
type plannerStudioResolver struct{ *Resolver }

func (r *Resolver) PlannerSubscription() PlannerSubscriptionResolver {
	return &plannerSubscriptionResolver{r}
}

func (r *Resolver) PlannerStudio() PlannerStudioResolver {
	return &plannerStudioResolver{r}
}

// plannerDate trims a YYYY-MM-DD date; blank means none.
func plannerDate(field string, value *string) (*string, error) {
	if value == nil || strings.TrimSpace(*value) == "" {
		return nil, nil
	}
	date := strings.TrimSpace(*value)
	if _, err := time.Parse("2006-01-02", date); err != nil {
		return nil, fmt.Errorf("%w: %s must be a YYYY-MM-DD date", ErrInput, field)
	}
	return &date, nil
}

func plannerText(value *string) *string {
	if value == nil || strings.TrimSpace(*value) == "" {
		return nil
	}
	text := strings.TrimSpace(*value)
	return &text
}

func plannerID(field string, value *string) (*int, error) {
	if value == nil || *value == "" {
		return nil, nil
	}
	id, err := strconv.Atoi(*value)
	if err != nil {
		return nil, fmt.Errorf("%w: invalid %s", ErrInput, field)
	}
	return &id, nil
}

func plannerName(value string) (string, error) {
	name := strings.TrimSpace(value)
	if name == "" {
		return "", fmt.Errorf("%w: name cannot be empty", ErrInput)
	}
	return name, nil
}

// plannerURL trims a link and adds https:// when it has no scheme; blank
// stays blank so updates can clear it.
func plannerURL(value *string) *string {
	if value == nil {
		return nil
	}
	url := strings.TrimSpace(*value)
	if url != "" && !strings.Contains(url, "://") {
		url = "https://" + url
	}
	return &url
}

func (r *queryResolver) PlannerSubscriptions(ctx context.Context) (ret []*models.PlannerSubscription, err error) {
	err = r.withReadTxn(ctx, func(ctx context.Context) error {
		ret, err = sqlite.PlannerSubscriptions(ctx)
		return err
	})
	return ret, err
}

func (r *queryResolver) PlannerListItems(ctx context.Context, list models.PlannerListKind) (ret []*models.PlannerListItem, err error) {
	err = r.withReadTxn(ctx, func(ctx context.Context) error {
		ret, err = sqlite.PlannerListItems(ctx, list)
		return err
	})
	return ret, err
}

func (r *queryResolver) PlannerStudios(ctx context.Context) (ret []*models.PlannerStudio, err error) {
	err = r.withReadTxn(ctx, func(ctx context.Context) error {
		ret, err = sqlite.PlannerStudios(ctx)
		return err
	})
	return ret, err
}

func (r *queryResolver) PlannerSettings(ctx context.Context) (ret *models.PlannerSettings, err error) {
	err = r.withReadTxn(ctx, func(ctx context.Context) error {
		ret, err = sqlite.PlannerSettingsGet(ctx)
		return err
	})
	return ret, err
}

func plannerSubscriptionFromInput(input PlannerSubscriptionInput) (s models.PlannerSubscription, err error) {
	if s.Name, err = plannerName(input.Name); err != nil {
		return s, err
	}
	subscribedOn, err := plannerDate("subscribed_on", &input.SubscribedOn)
	if err != nil {
		return s, err
	}
	if subscribedOn == nil {
		return s, fmt.Errorf("%w: subscribed_on is required", ErrInput)
	}
	s.SubscribedOn = *subscribedOn
	if s.CancelBy, err = plannerDate("cancel_by", input.CancelBy); err != nil {
		return s, err
	}
	if s.StudioID, err = plannerID("studio_id", input.StudioID); err != nil {
		return s, err
	}
	id, err := plannerID("id", input.ID)
	if err != nil {
		return s, err
	}
	if id != nil {
		s.ID = *id
	}
	return s, nil
}

func (r *mutationResolver) PlannerSubscriptionSave(ctx context.Context, input PlannerSubscriptionInput) (ret *models.PlannerSubscription, err error) {
	s, err := plannerSubscriptionFromInput(input)
	if err != nil {
		return nil, err
	}
	err = r.withTxn(ctx, func(ctx context.Context) error {
		ret, err = sqlite.PlannerSubscriptionSave(ctx, s)
		return err
	})
	return ret, err
}

func (r *mutationResolver) PlannerSubscriptionDestroy(ctx context.Context, id string, studioLastSubscribedOn *string) (bool, error) {
	subscriptionID, err := strconv.Atoi(id)
	if err != nil {
		return false, fmt.Errorf("%w: invalid id", ErrInput)
	}
	date, err := plannerDate("studio_last_subscribed_on", studioLastSubscribedOn)
	if err != nil {
		return false, err
	}
	if err := r.withTxn(ctx, func(ctx context.Context) error {
		return sqlite.PlannerSubscriptionDestroy(ctx, subscriptionID, date)
	}); err != nil {
		return false, err
	}
	return true, nil
}

func (r *mutationResolver) PlannerListItemCreate(ctx context.Context, list models.PlannerListKind, name string, url *string) (ret *models.PlannerListItem, err error) {
	if name, err = plannerName(name); err != nil {
		return nil, err
	}
	link := plannerText(plannerURL(url))
	err = r.withTxn(ctx, func(ctx context.Context) error {
		ret, err = sqlite.PlannerListItemCreate(ctx, list, name, link)
		return err
	})
	return ret, err
}

func (r *mutationResolver) PlannerListItemUpdate(ctx context.Context, input PlannerListItemUpdateInput) (ret *models.PlannerListItem, err error) {
	id, err := strconv.Atoi(input.ID)
	if err != nil {
		return nil, fmt.Errorf("%w: invalid id", ErrInput)
	}
	name := input.Name
	if name != nil {
		trimmed, err := plannerName(*name)
		if err != nil {
			return nil, err
		}
		name = &trimmed
	}
	err = r.withTxn(ctx, func(ctx context.Context) error {
		ret, err = sqlite.PlannerListItemUpdate(ctx, id, name, plannerURL(input.URL), input.Checked)
		return err
	})
	return ret, err
}

func plannerIDs(ids []string) ([]int, error) {
	ret := make([]int, 0, len(ids))
	for _, id := range ids {
		intID, err := strconv.Atoi(id)
		if err != nil {
			return nil, fmt.Errorf("%w: invalid id", ErrInput)
		}
		ret = append(ret, intID)
	}
	return ret, nil
}

func (r *mutationResolver) PlannerListItemsReorder(ctx context.Context, ids []string) (bool, error) {
	intIDs, err := plannerIDs(ids)
	if err != nil {
		return false, err
	}
	if err := r.withTxn(ctx, func(ctx context.Context) error {
		return sqlite.PlannerListItemsReorder(ctx, intIDs)
	}); err != nil {
		return false, err
	}
	return true, nil
}

func (r *mutationResolver) PlannerListItemsDestroy(ctx context.Context, ids []string) (bool, error) {
	intIDs, err := plannerIDs(ids)
	if err != nil {
		return false, err
	}
	if err := r.withTxn(ctx, func(ctx context.Context) error {
		return sqlite.PlannerListItemsDestroy(ctx, intIDs)
	}); err != nil {
		return false, err
	}
	return true, nil
}

func plannerStudioFromInput(input PlannerStudioInput) (s models.PlannerStudio, err error) {
	studioID, err := plannerID("studio_id", &input.StudioID)
	if err != nil {
		return s, err
	}
	if studioID == nil {
		return s, fmt.Errorf("%w: studio_id is required", ErrInput)
	}
	s.StudioID = *studioID
	if s.LastSubscribedOn, err = plannerDate("last_subscribed_on", input.LastSubscribedOn); err != nil {
		return s, err
	}
	s.Resubscribe = input.Resubscribe
	if s.LastSceneID, err = plannerID("last_scene_id", input.LastSceneID); err != nil {
		return s, err
	}
	// A library scene replaces any typed title.
	if s.LastSceneID == nil {
		s.LastSceneTitle = plannerText(input.LastSceneTitle)
	}
	s.Notes = plannerText(input.Notes)
	id, err := plannerID("id", input.ID)
	if err != nil {
		return s, err
	}
	if id != nil {
		s.ID = *id
	}
	return s, nil
}

func (r *mutationResolver) PlannerStudioSave(ctx context.Context, input PlannerStudioInput) (ret *models.PlannerStudio, err error) {
	s, err := plannerStudioFromInput(input)
	if err != nil {
		return nil, err
	}
	err = r.withTxn(ctx, func(ctx context.Context) error {
		ret, err = sqlite.PlannerStudioSave(ctx, s)
		return err
	})
	if errors.Is(err, sqlite.ErrPlannerStudioExists) {
		return nil, fmt.Errorf("%w: %v", ErrInput, err)
	}
	return ret, err
}

func (r *mutationResolver) PlannerStudioDestroy(ctx context.Context, id string) (bool, error) {
	intID, err := strconv.Atoi(id)
	if err != nil {
		return false, fmt.Errorf("%w: invalid id", ErrInput)
	}
	if err := r.withTxn(ctx, func(ctx context.Context) error {
		return sqlite.PlannerStudioDestroy(ctx, intID)
	}); err != nil {
		return false, err
	}
	return true, nil
}

func (r *mutationResolver) PlannerSettingsUpdate(ctx context.Context, input PlannerSettingsInput) (ret *models.PlannerSettings, err error) {
	date, err := plannerDate("last_physical_backup", input.LastPhysicalBackup)
	if err != nil {
		return nil, err
	}
	err = r.withTxn(ctx, func(ctx context.Context) error {
		ret, err = sqlite.PlannerSettingsSetLastPhysicalBackup(ctx, date)
		return err
	})
	return ret, err
}

func (r *mutationResolver) PlannerRemindersClaim(ctx context.Context, claims []*PlannerReminderClaimInput) (ret []string, err error) {
	slots := make(map[string]string, len(claims))
	for _, claim := range claims {
		slots[claim.Key] = claim.Slot
	}
	err = r.withTxn(ctx, func(ctx context.Context) error {
		ret, err = sqlite.PlannerReminderClaim(ctx, slots)
		return err
	})
	return ret, err
}

func (r *plannerSubscriptionResolver) Studio(ctx context.Context, obj *models.PlannerSubscription) (*models.Studio, error) {
	if obj.StudioID == nil {
		return nil, nil
	}
	return loaders.From(ctx).StudioByID.Load(*obj.StudioID)
}

func (r *plannerStudioResolver) Studio(ctx context.Context, obj *models.PlannerStudio) (*models.Studio, error) {
	return loaders.From(ctx).StudioByID.Load(obj.StudioID)
}

func (r *plannerStudioResolver) LastScene(ctx context.Context, obj *models.PlannerStudio) (*models.Scene, error) {
	if obj.LastSceneID == nil {
		return nil, nil
	}
	return loaders.From(ctx).SceneByID.Load(*obj.LastSceneID)
}
