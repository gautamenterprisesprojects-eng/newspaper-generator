"""Keep existing Indic glyphs/metrics and add only missing Latin fallback glyphs.
These derived assets are used solely by the additive Sandbox PDF adapter.
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.merge import Merger, Options
from fontTools.ttLib.scaleUpem import scale_upem
import json, tempfile, copy

def compatible_mark_tables(font):
    """Preserve positioning while making sparse anchors explicit for fontkit.

    OpenType null base anchors mean 'no attachment for this mark class'.
    The bundled PDF fontkit dereferences those nulls. Class-specific coverage
    lets it skip that pair, while retaining every valid anchor and glyph.
    """
    if 'GPOS' not in font:
        return
    for lookup in font['GPOS'].table.LookupList.Lookup:
        result=[]
        for outer in lookup.SubTable:
            table=outer.ExtSubTable if lookup.LookupType==9 else outer
            kind=outer.ExtensionLookupType if lookup.LookupType==9 else lookup.LookupType
            if kind!=4 or not any(anchor is None for record in table.BaseArray.BaseRecord for anchor in record.BaseAnchor):
                result.append(outer);continue
            for cls in range(table.ClassCount):
                marks=[i for i,record in enumerate(table.MarkArray.MarkRecord) if record.Class==cls]
                bases=[i for i,record in enumerate(table.BaseArray.BaseRecord) if record.BaseAnchor[cls] is not None]
                if not marks or not bases:
                    continue
                item=copy.deepcopy(outer)
                target=item.ExtSubTable if lookup.LookupType==9 else item
                target.ClassCount=1
                target.MarkCoverage.glyphs=[table.MarkCoverage.glyphs[i] for i in marks]
                target.MarkArray.MarkRecord=[copy.deepcopy(table.MarkArray.MarkRecord[i]) for i in marks]
                target.MarkArray.MarkCount=len(marks)
                for record in target.MarkArray.MarkRecord:
                    record.Class=0
                target.BaseCoverage.glyphs=[table.BaseCoverage.glyphs[i] for i in bases]
                target.BaseArray.BaseRecord=[copy.deepcopy(table.BaseArray.BaseRecord[i]) for i in bases]
                target.BaseArray.BaseCount=len(bases)
                for record in target.BaseArray.BaseRecord:
                    record.BaseAnchor=[record.BaseAnchor[cls]]
                result.append(item)
        lookup.SubTable=result
        lookup.SubTableCount=len(result)
root=Path(__file__).resolve().parents[1]
fonts=root/'public/fonts'; out=fonts/'sandbox-print'; out.mkdir(exist_ok=True)
mapping={}
for original in fonts.glob('*.ttf'):
    font=TTFont(original)
    cmap=font.getBestCmap()
    if not any(0x900<=code<=0x97f for code in cmap) or all(ord(c) in cmap for c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'):
        font.close(); continue
    sans='Sans' in original.name
    bold='Bold' in original.name or 'SemiBold' in original.name
    fallback=fonts/('draft-portable/Roboto-'+('Bold' if bold else 'Regular')+'.ttf') if sans else fonts/('Tinos-'+('Bold' if bold else 'Regular')+'.ttf')
    latin=TTFont(fallback)
    scale_upem(latin,font['head'].unitsPerEm)
    missing={code for code in latin.getBestCmap() if code not in cmap and code<0x900}
    opts=subset.Options(); opts.layout_features=[]
    sub=subset.Subsetter(options=opts);sub.populate(unicodes=missing);sub.subset(latin)
    with tempfile.TemporaryDirectory(prefix='pagemint-font-') as tmp:
        second=Path(tmp)/'latin.ttf';latin.save(second)
        options=Options();options.drop_tables=['MATH','DSIG']
        merged=Merger(options).merge([str(original),str(second)])
        compatible_mark_tables(merged)
        family='PageMint Print '+original.stem
        for name_id,value in [(1,family),(4,family),(6,family.replace(' ',''))]:
            merged['name'].setName(value,name_id,3,1,0x409)
        target=out/original.name;merged.save(target)
        assert all(ord(c) in merged.getBestCmap() for c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz')
    mapping['/fonts/'+original.name]='/fonts/sandbox-print/'+original.name
    font.close();latin.close()
(out/'mapping.json').write_text(json.dumps(mapping,indent=2)+'\n')
print(f'Prepared {len(mapping)} print faces with native Indic and Latin fallback glyphs.')
