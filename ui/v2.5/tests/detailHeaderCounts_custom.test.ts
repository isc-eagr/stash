import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");

test("vato detail shows the flat O track with its own bonus color", () => {
  const performer = read(
    "../src/components/Performers/PerformerDetails/Performer.tsx"
  );
  assert.match(performer, /<RatingAdvisorOTrackCustom[^>]*\bflat\b/s);

  const track = read("../src/components/Shared/RatingAdvisorOTrack_custom.tsx");
  assert.match(track, /renderTier\(tier, false\)/);

  const styles = read("../src/components/Shared/ratingAdvisor_custom.scss");
  assert.match(
    styles,
    /\.rating-advisor-o-track--flat \{\s*--rating-advisor-bonus-rgb:/
  );
});

test("studio detail O count opens the studio's O Stats tab", () => {
  const studio = read("../src/components/Studios/StudioDetails/Studio.tsx");
  assert.match(
    studio,
    /history\.push\(`\/studios\/\$\{studio\.id\}\/ostats`\)/
  );
  assert.match(studio, /eventKey="ostats"/);
  assert.equal(studio.match(/onValueClicked=\{openStudioOStats\}/g)?.length, 2);
});

test("studio StashDB Matches average is display only", () => {
  const counts = read(
    "../src/components/Studios/StudioDetails/StudioExtraCounts.tsx"
  );
  assert.doesNotMatch(counts, /href=/);
  assert.match(
    counts,
    /<span\s+className="scene-category-count stashdb-matches-average"/
  );
});
