from PIL import Image, ImageOps, ImageFilter, ImageChops
import random, os
RAW='/mnt/f/monika/art/raw/'; D='/mnt/f/monika/material/drawing/'; OUT='/mnt/f/monika/site/img/'
def save(im, name, w=1600, q=82):
    im = im.convert('RGB')
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(OUT + name + '.jpg', quality=q, optimize=True, progressive=True)
photos = {'studio_day':'studio_day','studio_evening':'studio_evening','studio_night':'studio_night','studio_void':'studio_void',
 'studio_closed':'studio_closed','hands_keys':'hands_keys','detail_metronome':'metronome','pressed_flower':'flower','dolls.v2':'dolls',
 'student_s':'student_s','student_n':'student_n','student_y':'student_y','student_s_gone':'student_s_gone','student_n_gone':'student_n_gone',
 'student_y_gone':'student_y_gone','teach_pov':'teach_pov','clubroom':'clubroom','about_late':'about_late','recital_spot':'recital_spot',
 'recital_hall':'recital_hall','hands_over':'hands_over','take_benches':'take_benches','free_window':'free_window','journal_rain':'rain',
 'test_about_2_6-flare':'about'}
for src, dst in photos.items(): save(Image.open(RAW + src + '.png'), dst)
for c in ['cam_play','cam_turn','cam_close','cam_empty','cam_hand']:
    im = Image.open(RAW + c + '.png'); h = round(im.width * 9 / 16); top = (im.height - h) // 2
    im = im.crop((0, top, im.width, top + h)).resize((1280, 720), Image.LANCZOS)
    im.save(OUT + c + '.jpg', quality=70)   # webcam: lower quality on purpose
paper = (243, 236, 223)
def scan(src, name, w=1400, crop=None, tint=(70, 60, 55)):
    im = Image.open(D + src).convert('RGBA')
    bg = Image.new('RGBA', im.size, (255, 255, 255, 255)); bg.alpha_composite(im); im = bg.convert('L')
    if crop: im = im.crop(crop)
    im = ImageOps.autocontrast(im, cutoff=1)
    ink = ImageOps.colorize(im, black=tint, white=paper)
    noise = Image.effect_noise(ink.size, 18).convert('L').filter(ImageFilter.GaussianBlur(0.6))
    ink = ImageChops.multiply(ink, Image.merge('RGB', [noise.point(lambda v: 225 + v * 30 // 255)] * 3))
    save(ink, name, w, 84)
for src, name in [('IMG_1161.PNG','draw_child'),('IMG_1151.PNG','draw_asleep'),('IMG_1150.PNG','draw_studies'),('IMG_1149.PNG','draw_heart'),
                  ('IMG_1154.JPG','draw_stand'),('IMG_1081.PNG','draw_desk'),('IMG_1163.PNG','draw_selfie')]:
    scan(src, name)
# colour pieces kept as-is
save(Image.open(D + 'IMG_1145.PNG'), 'draw_recital', 1600)
# about-portrait line art aligned to the photo (1024x1536 canvas)
la = Image.open(D + 'IMG_1148.PNG').convert('RGBA'); bg = Image.new('RGBA', la.size, (255,255,255,255)); bg.alpha_composite(la)
la = bg.convert('L'); s = float(os.environ.get('S', '0.667')); dx = int(os.environ.get('DX', '-10')); dy = int(os.environ.get('DY', '50'))
la = la.resize((round(la.width * s), round(la.height * s)), Image.LANCZOS)
canvas = Image.new('L', (1024, 1536), 255); canvas.paste(la, (dx, dy))
canvas = ImageOps.autocontrast(canvas, cutoff=1)
ink = ImageOps.colorize(canvas, black=(60, 52, 48), white=paper); save(ink, 'about_drawn', 1024, 84)
print('done')
