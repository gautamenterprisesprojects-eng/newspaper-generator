import type { SandboxElement } from "./types";
export const divisionSides = ["top", "right", "bottom", "left"] as const;
export type DivisionSide = typeof divisionSides[number];
export type DivisionLines = Partial<Record<DivisionSide, boolean>> & { color?: string; width?: number };
export function validateDivisionLines(element: SandboxElement) {
 const value = element.divisionLines;
 if (value === undefined) return;
 if (!(element.article || element.text) || !value || typeof value !== "object" || Array.isArray(value) ||
   Object.keys(value).some(key => ![...divisionSides, "color", "width"].includes(key)) ||
   divisionSides.some(side => value[side] !== undefined && typeof value[side] !== "boolean") ||
   value.color !== undefined && !/^#[0-9a-f]{6}$/i.test(value.color) ||
   value.width !== undefined && (!Number.isFinite(value.width) || value.width < .25 || value.width > 3))
  throw Error(`${element.name}: invalid division lines.`);
}
/** Inside the owner's bounds: no gutter growth, text reflow or extra elements.
 * The same point coordinates are painted by Konva and the vector PDF overlay. */
export function divisionLineSegments(element: SandboxElement) {
 if(element.article?.newsLink)return [];
 const value = element.divisionLines, b = element.bounds;
 if (element.hidden || !(element.article || element.text) || !value || b.width <= 0 || b.height <= 0) return [];
 const width = Math.min(value.width ?? .5, b.width, b.height), half = width / 2;
 const x = b.x + half, y = b.y + half, right = b.x + b.width - half, bottom = b.y + b.height - half;
 const points: Record<DivisionSide, number[]> = {top:[x,y,right,y],right:[right,y,right,bottom],bottom:[x,bottom,right,bottom],left:[x,y,x,bottom]};
 return divisionSides.filter(side => value[side]).map(side => ({id:`${element.id}:division:${side}`,side,points:points[side],width,color:value.color ?? "#222222"}));
}
