#!/usr/bin/env python3
"""Export the v3 site images from art/raw to site/img/v3 (run from the project root)."""
import os
from PIL import Image
ROOT = os.path.join(os.path.dirname(__file__), '..')
RAW = os.path.join(ROOT, 'art', 'raw'); OUT = os.path.join(ROOT, 'site', 'img', 'v3')
os.makedirs(OUT, exist_ok=True)
JOBS = {
    # testimonial portraits
    'st_s': (480, 480), 'st_s_gone': (480, 480), 'st_n': (480, 480), 'st_n_gone': (480, 480), 'st_y': (480, 480), 'st_y_gone': (480, 480),
    'you_blank': (480, 480), 'you_bow': (480, 480),
    # pages
    'about_m': (800, 1200), 'about_m_real': (800, 1200), 'about_m_blank': (800, 1200),
    'home_day': (1440, 960), 'home_night': (1440, 960), 'home_night_fig': (1440, 960),
    'rec_hall': (1600, 1067), 'rec_hall_fig2': (1600, 1067), 'rec_hall_turn': (1600, 1067),
    'clubroom': (1440, 960),
}
# newer sources for some of them (the old raw files are kept)
SRC = {'st_s_gone': 'st_s_gone2', 'rec_hall_turn': 'rec_hall_turn6', 'rec_hall_fig2': 'rec_hall_back5b', 'home_night_fig': 'home_night_fig6', 'st_y_gone': 'st_y_gone3', 'st_n_gone': 'st_n_gone4', 'you_bow': 'you_bow2', 'clubroom': 'clubroom_v4'}
for name, size in JOBS.items():
    p = os.path.join(RAW, SRC.get(name, name) + '.png')
    if not os.path.exists(p): print('missing', name); continue
    im = Image.open(p).convert('RGB').resize(size, Image.LANCZOS)
    if name == 'home_night_fig':
        # the three girls at the window: lift them about 15% so they read once you look, without lighting the room
        from PIL import ImageDraw, ImageEnhance, ImageFilter
        m = Image.new('L', size, 0); ImageDraw.Draw(m).ellipse((680, 70, 1140, 380), fill=255)
        im = Image.composite(ImageEnhance.Contrast(ImageEnhance.Brightness(im).enhance(1.17)).enhance(1.05), im, m.filter(ImageFilter.GaussianBlur(45)))
    im.save(os.path.join(OUT, name + '.jpg'), quality=84, optimize=True, progressive=True)
# her face, for the chat
a = Image.open(os.path.join(RAW, 'call_n_a.png')).convert('RGB').crop((588, 236, 968, 616)).resize((320, 320), Image.LANCZOS)
a.save(os.path.join(OUT, 'm_avatar.jpg'), quality=86)
d = Image.open(os.path.join(RAW, 'call_d.png')).convert('RGB').crop((588, 226, 968, 606)).resize((320, 320), Image.LANCZOS)
d.save(os.path.join(OUT, 'm_avatar_day.jpg'), quality=86)
print('ok')
