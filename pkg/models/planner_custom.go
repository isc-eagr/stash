package models

import (
	"fmt"
	"io"
	"strconv"
	"time"
)

// CUSTOM: Planner page records. Dates are local calendar days (YYYY-MM-DD).

// PlannerSubscription is an active paid subscription with an optional
// cancel-by reminder.
type PlannerSubscription struct {
	ID           int       `json:"id" db:"id"`
	Name         string    `json:"name" db:"name"`
	StudioID     *int      `json:"studio_id" db:"studio_id"`
	SubscribedOn string    `json:"subscribed_on" db:"subscribed_on"`
	CancelBy     *string   `json:"cancel_by" db:"cancel_by"`
	CreatedAt    time.Time `json:"created_at" db:"created_at"`
	UpdatedAt    time.Time `json:"updated_at" db:"updated_at"`
}

type PlannerListKind string

const (
	PlannerListKindChecklist PlannerListKind = "CHECKLIST"
	PlannerListKindWishlist  PlannerListKind = "WISHLIST"
)

func (e PlannerListKind) IsValid() bool {
	return e == PlannerListKindChecklist || e == PlannerListKindWishlist
}

func (e PlannerListKind) String() string {
	return string(e)
}

func (e *PlannerListKind) UnmarshalGQL(v interface{}) error {
	str, ok := v.(string)
	if !ok {
		return fmt.Errorf("enums must be strings")
	}
	*e = PlannerListKind(str)
	if !e.IsValid() {
		return fmt.Errorf("%s is not a valid PlannerListKind", str)
	}
	return nil
}

func (e PlannerListKind) MarshalGQL(w io.Writer) {
	fmt.Fprint(w, strconv.Quote(e.String()))
}

// PlannerListItem is one checklist or wishlist entry.
type PlannerListItem struct {
	ID        int             `json:"id" db:"id"`
	List      PlannerListKind `json:"list" db:"list"`
	Name      string          `json:"name" db:"name"`
	URL       *string         `json:"url" db:"url"`
	Checked   bool            `json:"checked" db:"checked"`
	CheckedAt *time.Time      `json:"checked_at" db:"checked_at"`
	CreatedAt time.Time       `json:"created_at" db:"created_at"`
	// Position is the manual order of open items.
	Position int `json:"position" db:"position"`
}

// PlannerStudio tracks a studio's last subscription and resubscribe plans.
type PlannerStudio struct {
	ID               int       `json:"id" db:"id"`
	StudioID         int       `json:"studio_id" db:"studio_id"`
	LastSubscribedOn *string   `json:"last_subscribed_on" db:"last_subscribed_on"`
	Resubscribe      bool      `json:"resubscribe" db:"resubscribe"`
	LastSceneID      *int      `json:"last_scene_id" db:"last_scene_id"`
	LastSceneTitle   *string   `json:"last_scene_title" db:"last_scene_title"`
	Notes            *string   `json:"notes" db:"notes"`
	UpdatedAt        time.Time `json:"updated_at" db:"updated_at"`
}

type PlannerSettings struct {
	LastPhysicalBackup *string `json:"last_physical_backup"`
}
