"use client";

import { Group, Rect, Text, Circle, Line } from "react-konva";
import type { ArticleLayoutTextBlock, FactBoxLayout } from "@/types/editor";
import { layoutFrameTextBlock } from "@/engines/FrameLayout/FrameLayoutEngine";

type FactBoxProps = {
  layout: FactBoxLayout;
};

const renderTextBlock = (block: ArticleLayoutTextBlock, semantic = false) => {
  const inkShift=(text:string,style:ArticleLayoutTextBlock["style"])=>semantic&&/[\u0900-\u097f]/u.test(text)&&(style.fontSize>=13||/\b(600|700|800|900|bold)\b/i.test(style.fontStyle??""))?Math.min(4,Math.max(2,style.fontSize*.1)):0;
  const frameLayout = layoutFrameTextBlock(block);
  const displayBlock = frameLayout.block;
  const frameBounds = frameLayout.frameBounds;

  return (
    <Group>
      {displayBlock.containerStyle && frameBounds ? (
      <Rect
        x={frameBounds.x}
        y={frameBounds.y}
        width={frameBounds.width}
        height={frameBounds.height}
        fill={displayBlock.containerStyle.containerBackgroundColor === "transparent" ? undefined : displayBlock.containerStyle.containerBackgroundColor}
        opacity={displayBlock.containerStyle.containerOpacity}
        stroke={displayBlock.containerStyle.containerBorderWidth > 0 ? displayBlock.containerStyle.containerBorderColor : undefined}
        strokeWidth={displayBlock.containerStyle.containerBorderWidth}
        dash={frameLayout.borderDash}
        cornerRadius={
          displayBlock.containerStyle.mode === "pill"
            ? frameBounds.height / 2
            : displayBlock.containerStyle.containerBorderRadius
        }
        listening={false}
      />
    ) : null}
    {displayBlock.lineBoxes.map((line, index) =>
      line.segments && line.segments.length > 0 ? (
        <Group key={`${line.text}-${index}`}>
          {line.segments.map((segment, segmentIndex) =>
            segment.style.backgroundColor ? (
              <Rect
                key={`${segment.text}-${index}-${segmentIndex}-background`}
                x={segment.x}
                y={segment.y}
                width={segment.width}
                height={segment.height}
                fill={segment.style.backgroundColor}
                listening={false}
              />
            ) : null,
          )}
          {line.segments.map((segment, segmentIndex) => (
            <Text
              key={`${segment.text}-${index}-${segmentIndex}`}
              x={segment.x}
              y={segment.y+inkShift(segment.text,segment.style)}
              width={segment.width / (semantic ? segment.scaleX ?? 1 : 1)}
              scaleX={semantic ? segment.scaleX ?? 1 : 1}
              height={segment.height}
              text={segment.text}
              {...segment.style}
              textDecoration={segment.style.textDecoration}
              wrap="none"
             listening={false} perfectDrawEnabled={false} />
          ))}
        </Group>
      ) : (
        <Text
          key={`${line.text}-${index}`}
          x={line.x}
          y={line.y+inkShift(line.text,line.style)}
          width={line.width / (semantic ? line.scaleX ?? 1 : 1)}
          scaleX={semantic ? line.scaleX ?? 1 : 1}
          height={line.height}
          text={line.text}
          {...line.style}
          textDecoration={line.style.textDecoration}
          wrap="none"
         listening={false} perfectDrawEnabled={false} />
      ),
    )}
    </Group>
  );
};

export function FactBox({ layout }: FactBoxProps) {
  return (
    <Group>
      <Rect
        x={layout.x}
        y={layout.y}
        width={layout.width}
        height={layout.height}
        fill={layout.fill}
        opacity={layout.fillOpacity}
        stroke={layout.fillOpacity === undefined ? layout.stroke : undefined}
        strokeWidth={layout.fillOpacity === undefined ? layout.strokeWidth : 0}
        cornerRadius={layout.borderRadius}
       listening={false} perfectDrawEnabled={false} />
      {layout.fillOpacity !== undefined && layout.strokeWidth > 0 ? <Rect x={layout.x} y={layout.y} width={layout.width} height={layout.height} stroke={layout.stroke} strokeWidth={layout.strokeWidth} cornerRadius={layout.borderRadius} listening={false} /> : null}
      {renderTextBlock(layout.headline)}
      {layout.dividers?.map((d,i)=><Rect key={`bulletin-divider-${i}`} x={d.x} y={d.y} width={d.width} height={d.height} fill={d.color} listening={false}/>)}
      {layout.bulletinMarks?.map((m,i)=>m.shape==="disc"?<Circle key={`mark-${i}`} x={m.x+m.size/2} y={m.y+m.size/2} radius={m.size/2} fill={m.color} opacity={m.opacity} listening={false}/>:m.shape==="diamond"?<Line key={`mark-${i}`} points={[m.x+m.size/2,m.y,m.x+m.size,m.y+m.size/2,m.x+m.size/2,m.y+m.size,m.x,m.y+m.size/2]} closed fill={m.color} opacity={m.opacity} listening={false}/>:<Rect key={`mark-${i}`} x={m.x} y={m.y} width={m.size} height={m.shape==="dash"?Math.max(.5,m.size/4):m.size} fill={m.color} opacity={m.opacity} listening={false}/>)}
      {layout.bullets.map((bullet, index) => (
        <Group key={`fact-box-bullet-${index}`}>{renderTextBlock(bullet,layout.sandboxBulletin)}</Group>
      ))}
    </Group>
  );
}
