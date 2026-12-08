/** Save/export wait for the active source transaction, including an IME commit. */
export async function flushInlineCopy(){
 if(typeof document==="undefined")return;
 const editor=document.querySelector<HTMLElement>("[data-composed-inline=true]");
 if(editor)await new Promise<void>(resolve=>editor.dispatchEvent(new CustomEvent("pagemint-finish-inline",{detail:resolve})));
}
