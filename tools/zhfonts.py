"""Rebuild the Chinese web fonts from the site's own text and the Monet script.
   Run after changing any Chinese copy:  python3 tools/zhfonts.py
   Two files per family: every character the site uses (loaded first), and the rest of
   GB2312 level 1 (loaded only if a typed name needs it)."""
import glob, os, subprocess, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE, SRC = os.path.join(ROOT, 'site'), os.path.join(ROOT, 'art', 'fonts')
FONTS = {'kai': 'LXGWWenKai-Regular.ttf', 'song': 'SourceHanSerifSC-Regular.otf'}
LATIN = 'U+0020-007E,U+00A0-00FF,U+2010-2027,U+2030-205E,U+2190-21FF,U+2600-26FF,U+3000-303F,U+FF00-FFEF'

# 名单和读音表里几千个生僻字不会原样出现在页面上。
SKIP = {'pinyin_map.json', 'name-rules.json', 'profanity.json'}
FILES = [os.path.join(SITE, 'index.html')] + glob.glob(os.path.join(SITE, 'js', '**', '*.js'), recursive=True)
FILES += [f for f in glob.glob(os.path.join(SITE, 'data', '**', '*.json'), recursive=True) if os.path.basename(f) not in SKIP]
FILES += glob.glob(os.path.join(ROOT, 'Monet', 'scripts', 'momo', '*.json'))
txt = ''.join(open(f, encoding='utf-8').read() for f in FILES)
used = sorted(set(ch for ch in txt if ord(ch) > 0x2E7F))
common = set()
for r in range(0xB0, 0xD8):
    for c in range(0xA1, 0xFF):
        try: common.add(bytes([r, c]).decode('gb2312'))
        except UnicodeDecodeError: pass
common = sorted(common - set(used))
tmp = tempfile.mkdtemp()
open(os.path.join(tmp, 'u.txt'), 'w').write(''.join(used)); open(os.path.join(tmp, 'c.txt'), 'w').write(''.join(common))
for key, fn in FONTS.items():
    src = os.path.join(SRC, fn)
    subprocess.run(['pyftsubset', src, f'--text-file={tmp}/u.txt', f'--unicodes={LATIN}', '--flavor=woff2', "--layout-features=*",
                    f'--output-file={SITE}/fonts/zh-{key}.woff2', '--no-hinting', '--desubroutinize'], check=True)
    subprocess.run(['pyftsubset', src, f'--text-file={tmp}/c.txt', '--flavor=woff2', '--layout-features=kern,vert',
                    f'--output-file={SITE}/fonts/zh-{key}-x.woff2', '--no-hinting', '--desubroutinize'], check=True)
print(f'{len(used)} characters in use, {len(common)} more for names')
for f in sorted(glob.glob(os.path.join(SITE, 'fonts', 'zh-*.woff2'))): print(os.path.basename(f), os.path.getsize(f) // 1024, 'KB')
