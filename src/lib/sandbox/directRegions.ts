import type {ArticleRegions,RegionKind} from "./regions";

/** Native projection records measured rectangles as MANUAL. Direct Sandbox
 * stories keep unmodified projected axes automatic; actual operator geometry
 * and Wizard semantic children retain their authored modes. Paint is ignored. */
export function directRegionDefaults(input:ArticleRegions):ArticleRegions {
 if(input.semanticIndependent)return input;
 const regions={...input.regions},defaults=input.defaults?structuredClone(input.defaults):undefined;
 for(const key of ["headline","subheadline","byline","caption","photoCredit","source"] as RegionKind[]){
  const r=regions[key],baseline=input.defaults?.[key];if(!r||!baseline)continue;
  const next={...r};
  for(const axis of ["x","y","width","height"] as const)
   if(r[axis]===baseline[axis]&&r[`${axis}Mode`]===baseline[`${axis}Mode`]){next[`${axis}Mode`]="AUTO";if(defaults?.[key])defaults[key]![`${axis}Mode`]="AUTO";}
  if(key==="byline"&&next.heightMode==="AUTO")next.maxLines=1;
  regions[key]=next;
 }
 return {...input,regions,defaults};
}
