from pathlib import Path
p=Path('src/engines/ArticleComposer/composeArticleBox.ts');s=p.read_text(encoding='utf8')
def replace(old,new):
 global s
 assert s.count(old)==1,(old[:100],s.count(old));s=s.replace(old,new)
replace('letterSpacing: resolveCharacterSpacing({ tracking: typographyControls.subheadlineTracking,','lineHeight: settings.sandbox ? 1.15 : editorialStyles.subheadline.lineHeight,\n        letterSpacing: resolveCharacterSpacing({ tracking: typographyControls.subheadlineTracking,')
replace('''    if (typographySettings.fontSizeOverrides?.subheadline === undefined) {
      while (measured.metrics.lineCount > 2 && fontSize > 8) {
        fontSize = Math.max(8, fontSize - .25);
        measured = measure(fontSize);
      }
    }''','''    // A Sandbox deck is one complete line. An authored size is its ceiling;
    // fitting changes the size rather than clipping or dropping source words.
    if (settings.sandbox) {
      let low = .5, high = fontSize;
      for (let attempt = 0; attempt < 16 &&
          (measured.metrics.lineCount > 1 || measured.metrics.overflow); attempt++) {
        fontSize = (low + high) / 2;
        const candidate = measure(fontSize);
        if (candidate.metrics.lineCount > 1 || candidate.metrics.overflow) high = fontSize;
        else { low = fontSize; measured = candidate; }
        if (high - low < .01) break;
      }
      measured = measure(low < high && measured.metrics.lineCount > 1 ? low : measured.style.fontSize);
    } else if (typographySettings.fontSizeOverrides?.subheadline === undefined) {
      while (measured.metrics.lineCount > 2 && fontSize > 8) {
        fontSize = Math.max(8, fontSize - .25);
        measured = measure(fontSize);
      }
    }''')
# The general single-line banner path must not undo the Sandbox measurement.
replace('if (subheadlineSingleLine && typographySettings.fontSizeOverrides?.subheadline === undefined) {','if (!settings.sandbox && subheadlineSingleLine && typographySettings.fontSizeOverrides?.subheadline === undefined) {')
replace('''  const subheadlineY = settings.sandbox
    ? Math.max(headlineFlowBottom + headlineToSubheadlineGap, sandboxHeadlineBottom + 3)''','''  const sandboxSubheadlineInk = settings.sandbox ? sandboxInk(subheadlineText, fittedSubheadlineStyle) : null;
  const subheadlineY = settings.sandbox
    ? Math.max(sandboxHeadlineBottom, headlineSitsInBox ? headlineFlowBottom : 0) + 3 +
      (sandboxSubheadlineInk?.actualBoundingBoxAscent ?? 0)''')
replace('''  const sandboxHeaderBottom = Math.max(sandboxHeadlineBottom,
    hasSubheadlineText ? Math.max(subheadline.y + subheadline.height, sandboxPrintedBottom(subheadline)) : 0);''','''  const sandboxHeaderBottom = Math.max(sandboxHeadlineBottom,
    headlineSitsInBox ? headlineFlowBottom : 0,
    hasSubheadlineText ? sandboxPrintedBottom(subheadline) +
      (articleData.subheadlineBanner.mode === "none" ? 0 : subheadlineContainerStyle.framePaddingBottom) : 0);''')
replace('''    ? Math.max(requestedContentStartY, sandboxHeaderBottom + 3 - sandboxInkTopOffset)''','''    ? sandboxHeaderBottom + 3 - sandboxInkTopOffset''')
replace('const mediaY = snapToBaseline(contentStartY, baselineGrid);','const mediaY = settings.sandbox ? contentStartY : snapToBaseline(contentStartY, baselineGrid);')
replace('const bodyY = snapToBaseline(bodyStartY, baselineGrid);','const bodyY = settings.sandbox ? bodyStartY : snapToBaseline(bodyStartY, baselineGrid);')
replace('''  const captionConsumesVerticalSpace =''','''  // Keep the native caption and its clipping frame, but reserve its measured
  // ink plus one point instead of the inherited leading/descender allowance.
  if (settings.sandbox && caption && articleData.caption.position === "below-image") {
    const bottom = sandboxPrintedBottom(caption.textBlock);
    caption.height = Math.max(1, bottom + 1 - caption.y);
    caption.textBlock.height = Math.max(1, bottom + 1 - caption.textBlock.y);
    caption.textBlock.layoutBounds = { ...caption.textBlock.layoutBounds!, height: caption.textBlock.height };
  }
  const captionConsumesVerticalSpace =''')
replace('''  const imageObstacleBottom =
    image
      ? snapToBaseline(''','''  const imageObstacleBottom =
    image && settings.sandbox
      ? Math.max(image.y + image.height, caption && captionConsumesVerticalSpace &&
          articleData.caption.position === "below-image" ? caption.y + caption.height : 0)
      : image
      ? snapToBaseline(''')
replace('''    imageRect: {
      x: image ? image.x - inset : 0,''','''    imageRect: settings.sandbox && imageObstacleRects.length ? imageObstacleRects[0] : {
      x: image ? image.x - inset : 0,''')
replace('''    const baselineRegion = clipped ? snapRegionToBaseline(clipped, lineAdvanceGrid) : null;''','''    const baselineRegion = settings.sandbox ? clipped : clipped ? snapRegionToBaseline(clipped, lineAdvanceGrid) : null;''')
replace('''cliffBylineY !== null || compactHeadlineByline || twoColumnLeftPhoto || compactEnglishThreeColumnPhoto || compactEnglishPhoto ? { gridSize: 1 } : baselineGrid,''','''settings.sandbox || cliffBylineY !== null || compactHeadlineByline || twoColumnLeftPhoto || compactEnglishThreeColumnPhoto || compactEnglishPhoto ? { gridSize: 1 } : baselineGrid,''')
replace('''  // Move the existing summary and dateline together, retaining their line''','''  if (settings.sandbox && byline.text && rawLeadRegion) {
    const tops = byline.lineBoxes.flatMap(line => (line.segments?.length ? line.segments : [line])
      .map(run => run.y - (sandboxInk(run.text, run.style)?.actualBoundingBoxAscent ?? 0)));
    const target = Math.max(sandboxHeaderBottom + 3, rawLeadRegion.y - sandboxInkTopOffset);
    if (tops.length) byline = shiftTextBlockY(byline, target - Math.min(...tops));
    if (bylineDivider) bylineDivider = { ...bylineDivider, y: sandboxPrintedBottom(byline) + 1 };
  }
  // Move the existing summary and dateline together, retaining their line''')
replace('''  const rawTotalLeadHeight =
    compactHeadlineByline''','''  const rawTotalLeadHeight =
    settings.sandbox && rawLeadRegion && byline.text
      ? Math.max(0, sandboxPrintedBottom(byline) + 3 - sandboxInkTopOffset - rawLeadRegion.y)
      : compactHeadlineByline''')
replace('''const shouldKeepMeasuredLeadReserve = tightWideEightColumnBylineToBodyGap''','''const shouldKeepMeasuredLeadReserve = Boolean(settings.sandbox) || tightWideEightColumnBylineToBodyGap''')
replace('''  const alignEnglishBodyRows = Boolean(
    settings.insidePageStyle''','''  const alignEnglishBodyRows = Boolean(
    !settings.sandbox && settings.insidePageStyle''')
p.write_text(s,encoding='utf8')
