#!/usr/bin/env python3
"""Batch her voice candidates: Mandarin system voices plus voices designed from her persona.

She never uses her voice on stream ("嗓子不太好"); it is heard at most twice, softly calling the player's
nickname. The test nickname 阿北 stands in for the player's name.
Outputs art/v5/audio/voice/candidates/<voice>/<line>.mp3
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mm

OUT = os.path.join(mm.ROOT, 'art', 'v5', 'audio', 'voice', 'candidates')
LINES = {
    'call':    '阿北。',
    'still':   '阿北……你还在吗？',
    'daily':   '今天也一起自习吧。困了就趴一会儿，我在这里。',
}
SYSTEM = ['Chinese (Mandarin)_Warm_Girl', 'Chinese (Mandarin)_Soft_Girl', 'Chinese (Mandarin)_Crisp_Girl',
          'Chinese (Mandarin)_Gentle_Senior', 'Chinese (Mandarin)_Sweet_Lady', 'Chinese (Mandarin)_Warm_Bestie']
DESIGNS = {
    'd1_sleepy':  '二十岁左右的女生，声音很轻很软，有点困，像深夜怕吵醒室友的小声说话。普通话标准，语速偏慢，句尾轻轻落下，不做作，不像播音员。',
    'd2_husky':   '娇小的年轻女生，嗓音清亮但很轻，带一点点沙哑，像嗓子不太舒服很久没开口说话。说话小心，停顿多，普通话。',
    'd3_close':   '安静温柔的年轻女声，像贴在耳边说话，气声多，平静，没有情绪起伏，有一点距离感。普通话。',
    'd4_nasal':   '清淡的年轻女声，略带鼻音，像刚睡醒，声音软软的，说话很短，普通话标准，自然不夸张。',
}

def main():
    jobs = []
    for v in SYSTEM:
        short = v.split('_', 1)[1]
        for lk, text in LINES.items():
            if not os.path.exists(f'{OUT}/sys_{short}/{lk}.mp3'):
                jobs.append((f'{short}/{lk}', mm.tts, (text, v, f'{OUT}/sys_{short}/{lk}.mp3'), {}))
        if not os.path.exists(f'{OUT}/sys_{short}/still_whisper.mp3'):
            jobs.append((f'{short}/still_whisper', mm.tts, (LINES['still'], v, f'{OUT}/sys_{short}/still_whisper.mp3'),
                         {'model': 'speech-2.6-hd', 'emotion': 'whisper'}))
    mm.run_parallel(jobs, workers=2)
    # designed voices: the design call returns a preview; then render the same lines with the new voice
    jobs = []
    ids = {}
    import json
    for name, prompt in DESIGNS.items():
        side = f'{OUT}/{name}/preview.json'
        if os.path.exists(side):
            ids[name] = json.load(open(side, encoding='utf-8')).get('voice_id'); continue
        try:
            ids[name] = mm.voice_design(prompt, LINES['daily'], f'{OUT}/{name}/preview.mp3')
            print('designed', name)
        except Exception as e:
            print('FAIL design', name, e)
    for name, vid in ids.items():
        if not vid: continue
        for lk, text in LINES.items():
            if not os.path.exists(f'{OUT}/{name}/{lk}.mp3'):
                jobs.append((f'{name}/{lk}', mm.tts, (text, vid, f'{OUT}/{name}/{lk}.mp3'), {}))
        if not os.path.exists(f'{OUT}/{name}/still_whisper.mp3'):
            jobs.append((f'{name}/still_whisper', mm.tts, (LINES['still'], vid, f'{OUT}/{name}/still_whisper.mp3'),
                         {'model': 'speech-2.6-hd', 'emotion': 'whisper'}))
    mm.run_parallel(jobs, workers=2)

if __name__ == '__main__':
    main()
