import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const scrubberSource = readFileSync(
  new URL(
    "../src/components/ScenePlayer/ScenePlayerScrubber.tsx",
    import.meta.url
  ),
  "utf8"
);
const scrubberStyles = readFileSync(
  new URL("../src/components/ScenePlayer/styles.scss", import.meta.url),
  "utf8"
);
const timelineMarkerSource = readFileSync(
  new URL("../src/components/ScenePlayer/markers.ts", import.meta.url),
  "utf8"
);
const markerPanelStyles = readFileSync(
  new URL("../src/components/Scenes/styles.scss", import.meta.url),
  "utf8"
);

assert.match(
  scrubberSource,
  /className=\{cx\(\s*"scrubber-tag-popover-trigger",[\s\S]*?getMarkerRatingCardClass\(marker\)\s*\)\}/,
  "scrubber marker tags receive the shared GOAT/Royal Sapphire rating class"
);

assert.match(
  scrubberStyles,
  /\.scrubber-tag-popover-trigger[\s\S]*?\.rating-royal-sapphire[\s\S]*?background:\s*linear-gradient\(135deg,\s*#102a68,\s*#1d4ed8/,
  "Royal Sapphire scrubber tags have a persistent sapphire treatment"
);

assert.equal(
  timelineMarkerSource.match(/classList\.add\("vjs-marker-royal-sapphire"\)/g)
    ?.length,
  2,
  "both timeline dots and timeline ranges receive the Royal Sapphire class"
);

assert.match(
  timelineMarkerSource,
  /card\.className = `scene-marker-highlight-popover-card \$\{[\s\S]*?ratingCardClass/,
  "timeline hover cards receive the marker's shared Royal Sapphire rating class"
);

const ratingCardStyles = readFileSync(
  new URL(
    "../src/components/Shared/ratingCardStyles_custom.scss",
    import.meta.url
  ),
  "utf8"
);
for (const theme of ["premium", "classic"]) {
  for (const tier of ["rating-5-stars", "rating-royal-sapphire"]) {
    assert.match(
      ratingCardStyles,
      new RegExp(
        `\\.scene-marker-highlight-popover-card[^{}]*\\)\\.rating-card-theme-${theme}\\.${tier}\\s*\\{\\s*--rating-card-accent-rgb`
      ),
      `marker hover cards use the ${theme} ${tier} card palette`
    );
  }
}
assert.match(
  ratingCardStyles,
  /html\.application-theme-masculine-black\s*:is\(\s*\.scene-marker-highlight-popover-card,\s*\.scene-marker-timeline-seek-picker\s*\)\.rating-card-theme-premium:is\(\.rating-5-stars,\s*\.rating-royal-sapphire\)/,
  "Black Steel marker hover cards and seek boxes follow the Black Steel tier card skin"
);
assert.match(
  timelineMarkerSource,
  /timestampPicker\.className =\s*`scene-marker-timestamp-picker scene-marker-timeline-seek-picker \$\{[\s\S]*?ratingCardClass/,
  "the seek box under a timeline hover card shares the card's tier class"
);
for (const theme of ["premium", "classic"]) {
  for (const tier of ["rating-5-stars", "rating-royal-sapphire"]) {
    assert.match(
      ratingCardStyles,
      new RegExp(
        `\\.scene-marker-timeline-seek-picker[^{}]*\\)\\.rating-card-theme-${theme}\\.${tier}\\s*\\{\\s*--rating-card-accent-rgb`
      ),
      `seek boxes use the ${theme} ${tier} card palette`
    );
  }
}
for (const styles of [scrubberStyles, markerPanelStyles]) {
  assert.doesNotMatch(
    styles,
    /\.scene-marker-highlight-popover-card:is\([\s\S]*?\)\.rating-royal-sapphire/,
    "marker hover card tiers are not redefined per surface"
  );
}
assert.match(
  readFileSync(
    new URL("../src/components/ScenePlayer/ScenePlayer.tsx", import.meta.url),
    "utf8"
  ),
  /const ratingCardClass = getMarkerRatingCardClass\(marker\);[\s\S]*?ratingCardClass: ratingCardClass \|\| undefined/,
  "timeline hover cards use the same Gold/Royal Sapphire lookup as the scrubber"
);

// Really Hot markers get gold everywhere GOAT markers get sapphire.
assert.equal(
  timelineMarkerSource.match(/classList\.add\("vjs-marker-gold"\)/g)?.length,
  2,
  "both timeline dots and timeline ranges receive the gold class"
);
assert.match(
  scrubberStyles,
  /\.scrubber-tag-popover-trigger[\s\S]*?\)\.rating-5-stars\s*\{\s*\.scrubber-tag\s*\{\s*background:\s*linear-gradient/,
  "Really Hot scrubber tags have a persistent gold treatment"
);
for (const selector of ["\\.vjs-marker", "\\.vjs-marker-range"]) {
  assert.match(
    scrubberStyles,
    new RegExp(
      `${selector}\\s*\\{[\\s\\S]*?&\\.vjs-marker-gold\\s*\\{\\s*border:\\s*1px solid rgb\\(var\\(--semantic-really-hot-rgb\\)\\)`
    ),
    `${selector} Really Hot markers get a gold rim`
  );
}
assert.match(
  markerPanelStyles,
  /\.scene-marker-activity-marker-box:where\([\s\S]*?\):is\(\.rating-5-stars,\s*\.rating-royal-sapphire\)/,
  "Really Hot pills get the gold rim beside GOAT sapphire"
);

const sapphireRim =
  /&\.vjs-marker-royal-sapphire\s*\{\s*border:\s*1px solid rgb\(var\(--semantic-goat-rgb\)\);\s*box-shadow:\s*0 0 0 1px rgba\(var\(--semantic-goat-rgb\),\s*0\.55\),\s*0 0 6px rgba\(var\(--semantic-goat-rgb\),\s*0\.75\);\s*box-sizing:\s*border-box;\s*\}/
    .source;
for (const selector of ["\\.vjs-marker", "\\.vjs-marker-range"]) {
  assert.match(
    scrubberStyles,
    new RegExp(`${selector}\\s*\\{[\\s\\S]*?${sapphireRim}`),
    `${selector} GOAT markers keep their tag color, with only a sapphire rim and glow`
  );
}
assert.doesNotMatch(
  timelineMarkerSource,
  /!marker\.isRoyalSapphire &&/,
  "GOAT timeline markers still get their tag color"
);
assert.doesNotMatch(
  markerPanelStyles,
  /\.scene-marker-activity-marker-box:where\([\s\S]*?\)\.rating-royal-sapphire\s*\{\s*background-color/,
  "GOAT marker pills keep their tag tint"
);
assert.doesNotMatch(
  readFileSync(
    new URL(
      "../src/components/Shared/ratingCardStyles_custom.scss",
      import.meta.url
    ),
    "utf8"
  ),
  /\.scene-marker-activity-marker-box\s*\)\.rating-card-theme-(premium|classic)\.rating-royal-sapphire\s*\{/,
  "the shared rating card styles leave GOAT marker pills to the tag tint"
);

assert.match(
  scrubberStyles,
  /\.vjs-marker-range\s*\{[\s\S]*?&:not\(\.vjs-negative-marker-range\)[\s\S]*?&:hover\s*\{[\s\S]*?box-shadow:\s*0 0 0 1px rgba\(255,\s*255,\s*255,\s*0\.78\),[\s\S]*?0 0 0 2px rgba\(126,\s*205,\s*255,\s*0\.28\)/,
  "hovered timeline ranges use a neutral contrast rim to separate same-color neighbors"
);

assert.match(
  scrubberStyles,
  /&\.vjs-negative-marker-range\s*\{[\s\S]*?z-index:\s*102;/,
  "negative timeline ranges remain above hovered positive ranges"
);

assert.doesNotMatch(
  scrubberStyles,
  /&\.vjs-marker-royal-sapphire\s*\{[\s\S]*?background-image:\s*linear-gradient/,
  "Royal Sapphire timeline markers avoid the busy metallic gradient"
);

const focusGlow = markerPanelStyles.match(
  /@keyframes scene-marker-focus-glow\s*\{[\s\S]*?\n\}/
)?.[0];

assert.ok(focusGlow, "the clicked-marker focus animation remains defined");
assert.match(
  focusGlow,
  /rgba\(217,\s*70,\s*239,/,
  "the clicked-marker aura uses a fuchsia interaction color"
);
assert.doesNotMatch(
  focusGlow,
  /rgba\(72,\s*175,\s*240,/,
  "the clicked-marker aura no longer competes with Royal Sapphire blue"
);
