"use client";
import { Group, Shape } from "react-konva";
import { PageHeader } from "./PageHeader";
import { drawReferencePublisherFallback, getReferencePublisherHeaderPlacement } from "@/engines/HeaderSystem/ReferencePublisherHeader";

export function ReferencePublisherHeader(props: Parameters<typeof PageHeader>[0]) {
  const { pageMaster, pageType = "city", resolvedHeader = null } = props;
  const frame = getReferencePublisherHeaderPlacement(pageMaster, pageType, resolvedHeader);
  return <Group clipX={0} clipY={0} clipWidth={frame.width} clipHeight={frame.bodyTop}>
    {!resolvedHeader && !props.masterHeaderEnabled
      ? <Shape listening={false} sceneFunc={ctx => drawReferencePublisherFallback(ctx._context, pageMaster, pageType,
        props.newspaperName || "", props.dateLabel || "", props.pageNumber || 1, props.sectionName || "")} />
      : <Group y={frame.y} scaleY={frame.scaleY}><PageHeader {...props} /></Group>}
  </Group>;
}
