#!/usr/bin/env python3
"""S. in the recital front row has no mouth. At the size the page shows her, the shadow under her nose
reads as pursed lips, so soften that crease and smooth the skin down to the chin. Run from the project root.
Writes art/raw/rec_hall_turn3.png from rec_hall_turn2.png."""
import os
import numpy as np, cv2
RAW = os.path.join(os.path.dirname(__file__), '..', 'art', 'raw')
im = cv2.imread(os.path.join(RAW, 'rec_hall_turn2.png'))
mask = np.zeros(im.shape[:2], np.uint8)
cv2.ellipse(mask, (398, 701), (13, 6), -8, 0, 360, 255, -1)      # the nostril crease
cv2.ellipse(mask, (413, 706), (4, 8), 0, 0, 360, 255, -1)        # the rim light on the lip bump
out = cv2.inpaint(im, mask, 5, cv2.INPAINT_TELEA)
# the skin from below the nose to the chin: blur it a little so nothing reads as a mouth
skin = np.zeros(im.shape[:2], np.float32)
cv2.ellipse(skin, (392, 724), (20, 22), 0, 0, 360, 1, -1)
skin = cv2.GaussianBlur(skin, (0, 0), 5)[..., None]
soft = cv2.GaussianBlur(out, (0, 0), 3.2)
out = (out * (1 - skin * .85) + soft * skin * .85).astype(np.uint8)
cv2.imwrite(os.path.join(RAW, 'rec_hall_turn3.png'), out)
print('ok')
