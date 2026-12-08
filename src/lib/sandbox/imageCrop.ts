import type {StoryImageCropSettings} from "@/types/editor";
export function validateSandboxImageCrop(crop:StoryImageCropSettings|undefined){
 if(crop===undefined)return;
 if(!crop||![crop.x,crop.y,crop.zoom,crop.rotation,crop.opacity].every(Number.isFinite)||Math.abs(crop.x)>2000||Math.abs(crop.y)>2000||crop.zoom<.1||crop.zoom>5||Math.abs(crop.rotation)>360||crop.opacity<0||crop.opacity>1)throw Error("Invalid saved image crop.");
}
