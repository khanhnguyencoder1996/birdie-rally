# gop3.py <name>... : three-way merge at statement level (lines here are long): every ';' ',' '{' '}' '(' ends a unit; conflicts are written to gop_<file>.txt and marked in the file
import sys, subprocess, os, re, tempfile
root = os.path.abspath('..')
def rd(p): return open(p, encoding='utf8', newline='').read().replace('\r\n', '\n')
def ex(s): return re.sub(r'([;,{}()?:]|&&|\|\|)(?!\n)', lambda m: m.group(1) + '\n\x01', s)
def back(s): return s.replace('\n\x01', '')
tot = 0
for n in sys.argv[1:]:
    D = root + '_nhanh_' + n
    for f in sorted(os.listdir(D + '/src')) + ['../work/motion_db.py', '../work/lowarm.py', '../work/strokes.json']:
        o = f'{D}/goc/src/{f}' if not f.startswith('..') else D + '/goc/' + os.path.basename(f)
        a, b = f'{root}/src/{f}', f'{D}/src/{f}'
        if not os.path.exists(o):
            open(a, 'w', encoding='utf8', newline='').write(rd(b)); print(n, 'new', f); continue
        if rd(o) == rd(b): continue
        T = tempfile.mkdtemp(); P = []
        crlf = b'\r\n' in open(a, 'rb').read()
        for i, s in enumerate((rd(a), rd(o), rd(b))):
            p = f'{T}/{i}'; open(p, 'w', encoding='utf8', newline='').write(ex(s)); P.append(p)
        r = subprocess.run(['git', 'merge-file', '-p', '--diff3', '-L', 'CHINH', '-L', 'GOC', '-L', n, *P], capture_output=True)
        t = r.stdout.decode('utf8'); c = len(re.findall(r'^<<<<<<< ', t, re.M)); tot += c
        out = back(t)
        if crlf: out = out.replace('\n', '\r\n')
        open(a, 'w', encoding='utf8', newline='').write(out); print(n, f, 'conflicts', c)
print('TOTAL', tot)
