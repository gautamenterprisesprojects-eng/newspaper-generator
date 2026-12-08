import { composeArticleBox } from "./composeArticleBox";
import { createCliffHeadingFixture, measureCliffHeadingSpacing } from "./CliffDualHeadingSpacingTests";
import { CLIFF_CENTERED_HEADLINES, headlineInkWidth } from "./CliffCenteredHeadlineTests";

export const CLIFF_GUTTER_HEADLINES = [...CLIFF_CENTERED_HEADLINES];
CLIFF_GUTTER_HEADLINES[2] = "Virat Kohli's fielding secret: Coach explains how star players get a feel of the game in advance";

export function getCliffBodyColumnGeometry(layout: ReturnType<typeof composeArticleBox>) {
  const full = new Map<number, { x: number; width: number; columnIndex: number }>();
  for (const c of layout.body.columns) {
    const previous = full.get(c.columnIndex);
    if (!previous || c.width > previous.width) full.set(c.columnIndex, { x: c.x, width: c.width, columnIndex: c.columnIndex });
  }
  const columns = [...full.values()].sort((a,b) => a.x-b.x);
  return { columns, gutters: columns.slice(1).map((c,i) => c.x-columns[i].x-columns[i].width) };
}

export function runCliffGutterTests() {
  const checks = [];
  for (const phase of [0,5]) for (const number of [1,2,3,4,5,6]) {
    const f = createCliffHeadingFixture(number,phase);f.articleData.headline=CLIFF_GUTTER_HEADLINES[number-1];
    const layout=composeArticleBox(f,f.articleData,f.compositionSettings),geometry=getCliffBodyColumnGeometry(layout);
    if (geometry.columns.length!==f.articleData.columnCount || geometry.gutters.some(g=>Math.abs(g-7)>.01))
      throw Error("English mixed-layout gutters must be 7pt: "+JSON.stringify({number,geometry}));
    if (layout.headline.lineCount===2 && headlineInkWidth(layout.headline.lineBoxes[0])<=headlineInkWidth(layout.headline.lineBoxes[1]))
      throw Error("Keep the approved headline shape");
    for (const c of layout.body.columns) for (const line of c.lines) {
      if (line.x<-.01 || line.x+line.width>f.width+.01 || line.y<-.01 || line.y+line.height>f.height+.01)
        throw Error("Text extends outside its article");
      const i=layout.image;
      if (i && Math.min(line.x+line.width,i.x+i.width)-Math.max(line.x,i.x)>.1 &&
          Math.min(line.y+line.height,i.y+i.height)-Math.max(line.y,i.y)>.1) throw Error("Text overlaps the photo");
      if (Math.abs((f.y+line.y)/12-Math.round((f.y+line.y)/12))>.001) throw Error("Body leaves the page grid");
    }
    checks.push({number,phase,...geometry,spacing:measureCliffHeadingSpacing(layout),bodyLines:layout.body.lineCount,
      photo:layout.image ? {x:layout.image.x,y:layout.image.y,width:layout.image.width,height:layout.image.height}:null});
  }
  return {cases:checks.length,gutterPt:7,headlineShapePreserved:true,photoOverlap:false,sharedBaselines:true,checks};
}
