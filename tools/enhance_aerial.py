"""Rebuild the hero aerial from the approved overview PNG.

Crops the full aerial strip, inpaints the UI that was baked into it (search bar, bell,
avatar, headline, location, alarm counter), upscales 2x and enhances it.
Writes assets/aerial-header.jpg (night grade, dark theme) and
assets/aerial-header-light.jpg (lifted twilight grade, light theme).

usage: python enhance_aerial.py
"""
import os
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(os.path.dirname(ROOT), 'Taj City operations dashboard with clean header.png')
X0, Y0, X1, Y1 = 536, 0, 1536, 360

img = cv2.imread(SRC)[Y0:Y1, X0:X1].copy()
h, w = img.shape[:2]
hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
H, S, V = hsv[..., 0].astype(int), hsv[..., 1].astype(int), hsv[..., 2].astype(int)

mask = np.zeros((h, w), np.uint8)
# UI over open water: replace the whole box
for (x, y, x2, y2) in [(0, 18, 222, 74), (850, 24, 896, 70), (912, 16, 975, 78), (0, 195, 100, 262), (0, 268, 110, 305), (268, 250, 336, 318), (336, 252, 392, 304), (336, 302, 482, 338)]:
    mask[y:y2, x:x2] = 255
# UI over the city edge: replace only the text / icon pixels
text = ((V > 150) & (S < 95)) | ((H >= 18) & (H <= 38) & (S > 120) & (V > 140))
for (x, y, x2, y2) in [(100, 195, 222, 262), (278, 210, 455, 246)]:
    box = np.zeros((h, w), bool)
    box[y:y2, x:x2] = True
    mask[cv2.dilate((box & text).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0] = 255
mask = cv2.dilate(mask, np.ones((3, 3), np.uint8))
clean = cv2.inpaint(img, mask, 5, cv2.INPAINT_TELEA)
# soften the inpainted areas so they blend with the water texture
blur = cv2.GaussianBlur(clean, (0, 0), 6)
m = cv2.GaussianBlur(mask, (0, 0), 4).astype(np.float32)[..., None] / 255.0
clean = (clean * (1 - m * 0.6) + blur * (m * 0.6)).astype(np.uint8)

# 2x upscale + enhancement
up = cv2.resize(clean, (w * 2, h * 2), interpolation=cv2.INTER_LANCZOS4)
up = cv2.fastNlMeansDenoisingColored(up, None, 3, 3, 7, 21)
lab = cv2.cvtColor(up, cv2.COLOR_BGR2LAB)
L, A, B = cv2.split(lab)
L = cv2.createCLAHE(clipLimit=1.5, tileGridSize=(8, 8)).apply(L)
lab = cv2.merge([L, A, B])
up = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)
soft = cv2.GaussianBlur(up, (0, 0), 2.0)
up = cv2.addWeighted(up, 1.45, soft, -0.45, 0)  # unsharp mask
# richer colour + warm glow on the street lights
hsv = cv2.cvtColor(up, cv2.COLOR_BGR2HSV).astype(np.float32)
hsv[..., 1] = np.clip(hsv[..., 1] * 1.08, 0, 255)
up = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)
glow_src = np.where((cv2.cvtColor(up, cv2.COLOR_BGR2GRAY) > 215)[..., None], up, 0).astype(np.uint8)
glow = cv2.GaussianBlur(glow_src, (0, 0), 9)
night = cv2.add(up, (glow * np.array([0.06, 0.16, 0.26])).astype(np.uint8))
# deepen the water towards the dashboard navy (#020f1f)
gray = cv2.cvtColor(night, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0
dark = np.clip((0.22 - gray) / 0.22, 0, 1)[..., None]
night = (night * (1 - dark * 0.5) + np.array([31, 15, 2]) * (dark * 0.5)).astype(np.uint8)
cv2.imwrite(os.path.join(ROOT, 'assets', 'aerial-header.jpg'), night, [cv2.IMWRITE_JPEG_QUALITY, 90])

# light theme: lift the shadows into a pale twilight blue, keep the warm lights
f = night.astype(np.float32) / 255.0
lift = 1 - (1 - f) ** 2.6
lum = cv2.cvtColor(night, cv2.COLOR_BGR2GRAY).astype(np.float32)[..., None] / 255.0
tint = np.array([0.93, 0.89, 0.85])  # pale steel blue (BGR)
water = np.clip(1 - lum * 3, 0, 1)
light = lift * (1 - water * 0.55) + tint * (water * 0.55)
light = np.clip(light * 255, 0, 255).astype(np.uint8)
cv2.imwrite(os.path.join(ROOT, 'assets', 'aerial-header-light.jpg'), light, [cv2.IMWRITE_JPEG_QUALITY, 90])
print('wrote', night.shape)
