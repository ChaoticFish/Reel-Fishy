# Fills the Contents placeholders with PAGEREF fields (cached page numbers), writes the final .docx.
import json, re, sys, zipfile
src, out = sys.argv[1], sys.argv[2]
toc = {t['id']: t for t in json.load(open('toc.json'))}
zin = zipfile.ZipFile(src)
items = {n: zin.read(n) for n in zin.namelist()}
doc = items['word/document.xml'].decode('utf8')
def repl(m):
    run, tid = m.group(0), m.group(1)
    rpr = re.search(r'<w:rPr>.*?</w:rPr>', run)
    rpr = rpr.group(0) if rpr else ''
    page = str(toc[tid]['page'] or '0')
    return f'<w:fldSimple w:instr=" PAGEREF {tid} \\h "><w:r>{rpr}<w:t>{page}</w:t></w:r></w:fldSimple>'
doc, n = re.subn(r'<w:r>(?:(?!</w:r>).)*?@@P:(_TocRF\d+)@@(?:(?!</w:r>).)*?</w:r>', repl, doc, flags=re.S)
assert n == len(toc), (n, len(toc))
items['word/document.xml'] = doc.encode('utf8')
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for name, data in items.items():
        if not name.endswith('/'):
            z.writestr(name, data)
print('contents entries:', n)
