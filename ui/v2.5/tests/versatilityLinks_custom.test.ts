import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import cx from "classnames";
import ts from "typescript";
import * as scale from "../src/components/Performers/PerformerDetails/versatilityScale_custom.ts";
import * as navigation from "../src/utils/navigation_custom.ts";
import * as sortHighlight from "../src/components/Shared/catalogCardSortHighlight_custom.ts";

let roleTagIds = { sexTagId: "sex", oralTagId: "oral", facialTagId: "facial" };
function loadComponent(file: string) {
  const exports: Record<string, React.FC<any>> = {};
  runInNewContext(
    ts.transpileModule(
      readFileSync(
        new URL(
          `../src/components/Performers/PerformerDetails/${file}`,
          import.meta.url
        ),
        "utf8"
      ),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.React,
          esModuleInterop: true,
        },
      }
    ).outputText,
    {
      exports,
      require: (name: string) => {
        if (name === "react") return React;
        if (name === "classnames") return cx;
        if (name === "./versatilityScale_custom") return scale;
        if (name === "./VersatilitySplitBar_custom")
          return loadComponent("VersatilitySplitBar_custom.tsx");
        if (name === "src/utils/navigation_custom") return navigation;
        if (name === "src/components/Shared/catalogCardSortHighlight_custom")
          return sortHighlight;
        if (name === "src/hooks/Config")
          return {
            useConfigurationContext: () => ({
              configuration: { ui: { roleTagIds } },
            }),
          };
        if (name === "react-router-dom")
          return {
            Link: ({ to, children, ...props }: any) =>
              React.createElement("a", { href: to, ...props }, children),
          };
        if (name === "src/utils/text")
          return {
            __esModule: true,
            default: { secondsToTimestamp: (seconds: number) => `${seconds}s` },
          };
        if (
          name.endsWith(".scss") ||
          name === "src/components/Shared/HoverPopover"
        )
          return {};
        throw new Error(`Unexpected dependency: ${name}`);
      },
    }
  );
  return exports;
}

const { PerformerCardVersatilityRow } = loadComponent(
  "PerformerCardVersatility_custom.tsx"
);
const cardProps = {
  category: "sex",
  icon: null,
  toppedPartners: 1,
  bottomedPartners: 2,
  topUrl: "/top",
  bottomUrl: "/bottom",
};
const card = renderToStaticMarkup(
  React.createElement(PerformerCardVersatilityRow, cardProps)
);
assert.match(
  card,
  /versatility-percent is-bottom">67%<\/span>/,
  "the larger side's percentage follows the bar in its color"
);
assert.doesNotMatch(card, />33%</, "only the larger side's percentage shows");
assert.match(
  card,
  /is-bottom" style="flex-grow:0\.666[^"]*"><a[^>]*href="\/bottom"[^>]*>2<\/a>/,
  "the bottom count sits in the green piece, sized by its share"
);
assert.match(
  card,
  /is-top" style="flex-grow:0\.333[^"]*"><a[^>]*href="\/top"[^>]*>1<\/a>/,
  "the top count sits in the blue piece"
);
const exclusiveTop = renderToStaticMarkup(
  React.createElement(PerformerCardVersatilityRow, {
    ...cardProps,
    bottomedPartners: 0,
  })
);
assert.doesNotMatch(
  exclusiveTop,
  /piece is-bottom/,
  "a side with no partners has no piece"
);
assert.match(exclusiveTop, /versatility-percent is-top">100%</);
const empty = renderToStaticMarkup(
  React.createElement(PerformerCardVersatilityRow, {
    ...cardProps,
    toppedPartners: 0,
    bottomedPartners: 0,
  })
);
assert.doesNotMatch(empty, /versatility-split/);
assert.match(empty, /track is-empty/);

const { PerformerVersatility } = loadComponent(
  "PerformerVersatility_custom.tsx"
);
const detailProps = {
  performer: { id: "42", name: "Vato" },
  linkTarget: "_blank",
  sexToppedPartners: 1,
  sexBottomedPartners: 2,
  oralToppedPartners: 3,
  oralBottomedPartners: 4,
  facialToppedPartners: 5,
  facialBottomedPartners: 0,
};
const detail = renderToStaticMarkup(
  React.createElement(PerformerVersatility, detailProps)
);
const links = [...detail.matchAll(/href="([^"]+)"/g)].map((match) =>
  match[1].replaceAll("&amp;", "&")
);
assert.equal(links.length, 5, "zero partner counts stay unlinked");
for (const [index, role, tag, depth] of [
  [0, "bottom", "sex", 0],
  [1, "top", "sex", 0],
  [2, "bottom", "oral", -1],
  [3, "top", "oral", -1],
] as const) {
  const url = new URL(links[index], "http://localhost");
  assert.equal(url.pathname, "/scenes");
  const criteria = url.searchParams.getAll("c").map(JSON.parse);
  assert.equal(criteria.length, 1, "oral links also include sex scenes");
  const group = criteria[0].groups[0];
  assert.equal(group.tag_ids[0].id, tag);
  assert.equal(group.depth, depth);
  assert.equal(group[`${role}_performer_ids`][0].id, "42");
}
const facial = new URL(links[4], "http://localhost");
assert.equal(facial.pathname, "/scenes/markers");
assert.equal(
  JSON.parse(facial.searchParams.get("c")!).top_performer_ids[0].id,
  "42"
);
assert.match(detail, /target="_blank"/);
const tabLinks = [
  ...renderToStaticMarkup(
    React.createElement(PerformerVersatility, {
      ...detailProps,
      inPerformerTabs: true,
    })
  ).matchAll(/href="([^"]+)"/g),
].map((match) => match[1].replaceAll("&amp;", "&"));
assert.deepEqual(
  tabLinks.map((link) => new URL(link, "http://localhost").pathname),
  [
    "/performers/42/scenes",
    "/performers/42/scenes",
    "/performers/42/scenes",
    "/performers/42/scenes",
    "/performers/42/markers",
  ],
  "Vato Detail scene and marker links open his Scenes and Markers tabs"
);
assert.equal(
  tabLinks[4].slice(tabLinks[4].indexOf("?")),
  links[4].slice(links[4].indexOf("?")),
  "Markers tab links keep the same filters"
);
assert.equal(
  tabLinks[0].slice(tabLinks[0].indexOf("?")),
  links[0].slice(links[0].indexOf("?")),
  "Scenes tab links keep the same filters"
);
roleTagIds = {} as typeof roleTagIds;
assert.doesNotMatch(
  renderToStaticMarkup(React.createElement(PerformerVersatility, detailProps)),
  /href=/,
  "missing configured tags leave readable plain labels"
);

const { PerformerVersatilityByTime } = loadComponent(
  "PerformerVersatility_custom.tsx"
);
const byTime = renderToStaticMarkup(
  React.createElement(PerformerVersatilityByTime, {
    sexTopSeconds: 30,
    sexBottomSeconds: 90,
    oralTopSeconds: 60,
    oralBottomSeconds: 20,
  })
);
assert.deepEqual(
  [...byTime.matchAll(/<h3>([^<]+)<\/h3>/g)].map((match) => match[1]),
  ["Sex", "Oral"],
  "Versatility by Time shows only Sex and Oral bars"
);
assert.match(byTime, /Got fucked for 90s/);
assert.deepEqual(
  [...byTime.matchAll(/piece is-(\w+)"[^>]*>([^<]+)</g)].map(
    (match) => `${match[1]} ${match[2]}`
  ),
  ["bottom 75%", "top 25%", "bottom 25%", "top 75%"],
  "each piece prints its own percentage"
);
assert.match(
  renderToStaticMarkup(
    React.createElement(PerformerVersatilityByTime, {
      sexTopSeconds: 1000,
      sexBottomSeconds: 1,
      oralTopSeconds: 0,
      oralBottomSeconds: 0,
    })
  ),
  /piece is-bottom"[^>]*>&lt;1%</,
  "a sliver that rounds to 0% still reads as present"
);
assert.match(byTime, /Got his pito sucked for 60s/);
console.log("Versatility percentage and role link tests passed.");
