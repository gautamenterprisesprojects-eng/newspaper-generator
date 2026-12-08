from pathlib import Path
p=Path('src/engines/ArticleComposer/composeArticleBox.ts');s=p.read_text(encoding='utf8');s='import { measureSandboxInk } from "@/lib/sandbox/inkMetrics";\n'+s
start=s.index('  const sandboxInkContext = settings.sandbox');end=s.index('  const sandboxPrintedBottom',start)
s=s[:start]+'''  const sandboxInk = (text: string, style: ArticleTextStyle) =>
    settings.sandbox ? measureSandboxInk(text, style) : null;
'''+s[end:];p.write_text(s,encoding='utf8')
