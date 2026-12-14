package api

// CUSTOM: Deletion guard. The delete dialogs read it to block items with O's
// and warn about the rest; destroy mutations refuse items with O's.

import (
	"context"
	"fmt"
	"strconv"
	"strings"

	"github.com/stashapp/stash/internal/api/loaders"
	"github.com/stashapp/stash/pkg/models"
	"github.com/stashapp/stash/pkg/sliceutil/stringslice"
	"github.com/stashapp/stash/pkg/sqlite"
)

var deletionGuardEntitiesCustom = map[DeletionGuardEntity]string{
	DeletionGuardEntityScene:     sqlite.DeletionGuardSceneCustom,
	DeletionGuardEntityImage:     sqlite.DeletionGuardImageCustom,
	DeletionGuardEntityGallery:   sqlite.DeletionGuardGalleryCustom,
	DeletionGuardEntityPerformer: sqlite.DeletionGuardPerformerCustom,
	DeletionGuardEntityStudio:    sqlite.DeletionGuardStudioCustom,
	DeletionGuardEntityGroup:     sqlite.DeletionGuardGroupCustom,
}

func (r *queryResolver) DeletionGuard(ctx context.Context, entity DeletionGuardEntity, ids []string) ([]*DeletionGuardItem, error) {
	intIDs, err := stringslice.StringSliceToIntSlice(ids)
	if err != nil {
		return nil, fmt.Errorf("converting ids: %w", err)
	}
	var items []*sqlite.DeletionGuardItemCustom
	if err := r.withReadTxn(ctx, func(ctx context.Context) error {
		items, err = sqlite.DeletionGuardCustom(ctx, deletionGuardEntitiesCustom[entity], intIDs)
		return err
	}); err != nil {
		return nil, err
	}

	ret := make([]*DeletionGuardItem, len(items))
	for i, item := range items {
		ret[i] = &DeletionGuardItem{
			ID:          strconv.Itoa(item.ID),
			Name:        item.Name,
			OCount:      item.OCount,
			FacialCount: item.FacialCount,
		}
		if item.Tier != "" {
			tier := item.Tier
			ret[i].Tier = &tier
		}
		if ret[i].GoldVatos, err = deletionGuardVatosCustom(ctx, item.GoldVatoIDs); err != nil {
			return nil, err
		}
		if ret[i].LastVatos, err = deletionGuardVatosCustom(ctx, item.LastVatoIDs); err != nil {
			return nil, err
		}
	}
	return ret, nil
}

func deletionGuardVatosCustom(ctx context.Context, ids []int) ([]*models.Performer, error) {
	if len(ids) == 0 {
		return []*models.Performer{}, nil
	}
	performers, errs := loaders.From(ctx).PerformerByID.LoadAll(ids)
	if err := firstError(errs); err != nil {
		return nil, err
	}
	return performers, nil
}

// rejectDeletionWithOsCustom refuses to delete items that have O's.
func (r *mutationResolver) rejectDeletionWithOsCustom(ctx context.Context, entity DeletionGuardEntity, ids []int) error {
	var items []*sqlite.DeletionGuardItemCustom
	if err := r.withReadTxn(ctx, func(ctx context.Context) error {
		var err error
		items, err = sqlite.DeletionGuardCustom(ctx, deletionGuardEntitiesCustom[entity], ids)
		return err
	}); err != nil {
		return err
	}
	var blocked []string
	for _, item := range items {
		if item.OCount > 0 {
			blocked = append(blocked, item.Name)
		}
	}
	if len(blocked) == 0 {
		return nil
	}
	return fmt.Errorf("can't delete items with O's: %s", strings.Join(blocked, ", "))
}
