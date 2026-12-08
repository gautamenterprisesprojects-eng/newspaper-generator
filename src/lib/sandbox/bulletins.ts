/** Optional canonical metadata; never substitute subheadings or another language. */
export function storyBulletins(value:unknown,language:"hindi"|"english",headline=""):string[]{
 if(!Array.isArray(value))return [];
 const seen=new Set([headline.trim().toLocaleLowerCase()]);return value.flatMap(v=>{
  if(typeof v!=="string")return[];const text=v.replace(/\s+/gu," ").trim(),key=text.toLocaleLowerCase();
  if(!text||text.length>450||seen.has(key)||/[*`#<>]|\]\(/u.test(text))return[];
  if(language==="hindi"?!/[\u0900-\u097f]/u.test(text):!/[a-z]/iu.test(text)||/[\u0900-\u097f]/u.test(text))return[];
  seen.add(key);return[text];
 }).slice(0,4);
}
