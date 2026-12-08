import type {PrintPDFArticle} from "@/engines/PrintPDFEngine/PrintPDFTypes";
/** Flatten only explicitly linked summary layers, before native font collection.
 * The source article is not copied or assigned to another runtime story slot. */
export function expandSemanticPrintArticles<T extends PrintPDFArticle>(articles:T[]):T[]{
 return articles.flatMap(article=>{
  const insets=article.layout.semanticInsets;if(!insets?.length)return[article];
  const root={...article,layout:{...article.layout,semanticInsets:undefined}};
  return[root,...insets.map(inset=>({...article,imageAssetId:undefined,articleBox:{...article.articleBox,id:inset.id,x:article.articleBox.x+inset.frame.x,y:article.articleBox.y+inset.frame.y,width:inset.frame.width,height:inset.frame.height},layout:inset.layout}))];
 });
}
