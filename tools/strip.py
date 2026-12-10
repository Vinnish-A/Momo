"""cut a full-page screenshot into readable strips: strip.py in.png outprefix [width] [height]"""
import sys
from PIL import Image
im = Image.open(sys.argv[1]); w = int(sys.argv[3]) if len(sys.argv) > 3 else 1100; h = int(sys.argv[4]) if len(sys.argv) > 4 else 1300
k = w / im.width; im = im.resize((w, int(im.height * k)))
for i in range(0, im.height, h): im.crop((0, i, w, min(im.height, i + h))).save(f'{sys.argv[2]}{i // h}.jpg', quality=82)
print((im.height + h - 1) // h)
