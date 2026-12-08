import type {ValidationReport} from "./types";
import type {SandboxSample} from "./sample";
/** Structural validation and visible text fitting share the toolbar result. */
export function previewValidation(structure:ValidationReport,articles:SandboxSample[],error=""):ValidationReport {
 const issues=[...structure.issues];
 for(const item of articles)for(const issue of item.regionIssues??[])issues.push({severity:"error",code:`region-${issue.kind}`,elementId:item.story.id,message:`${item.story.name}: ${issue.message}`});
 if(error)issues.push({severity:"error",code:"composition",message:error});
 return {valid:!issues.some(i=>i.severity==="error"),issues};
}
