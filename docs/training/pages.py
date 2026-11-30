# Finds which page each heading lands on in the rendered PDF.
import json, subprocess, sys
pdf = sys.argv[1]
toc = json.load(open('toc.json'))
npages = int([l for l in subprocess.run(['pdfinfo', pdf], capture_output=True, text=True).stdout.splitlines() if l.startswith('Pages:')][0].split()[1])
pages = {}
texts = [subprocess.run(['pdftotext', '-f', str(i), '-l', str(i), '-layout', pdf, '-'], capture_output=True, text=True).stdout for i in range(1, npages + 1)]
for t in toc:
    for i, tx in enumerate(texts, 1):
        if i <= 2: continue
        if any(l.strip() == t['text'] for l in tx.splitlines()):
            pages[t['id']] = i; break
json.dump(pages, open('pages.json', 'w'))
print(npages, 'pages', pages)
