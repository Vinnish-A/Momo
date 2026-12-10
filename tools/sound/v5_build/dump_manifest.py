import json,sys
m=json.load(open('/mnt/f/monika/art/v5/audio/candidates/sfx/manifest.json'))
for e in m:
    print(f"## {e['file']}  [{e['license']}] {e.get('duration_s')}s ch{e.get('channels')}")
    print("   ", e.get('title'))
    print("   ", (e.get('notes') or '')[:600])
