# Jana gambar contoh untuk data demo (banner pos, slip bayaran, PDF lampiran). Semua rekaan.
# Guna: python3 scripts/demo-aset/jana-aset.py
import math, os
from PIL import Image, ImageDraw, ImageFont
D = os.path.dirname(os.path.abspath(__file__))
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
FR = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'

def banner(nama, tajuk, sub, warna, corak):
    W, H = 800, 420
    im = Image.new('RGB', (W, H), warna[0])
    d = ImageDraw.Draw(im)
    for y in range(H):  # kecerunan menegak
        t = y / H
        c = tuple(int(warna[0][i] * (1 - t) + warna[1][i] * t) for i in range(3))
        d.line([(0, y), (W, y)], fill=c)
    hl = tuple(min(255, v + 40) for v in warna[0])
    if corak == 'bintang':
        for cx in range(-40, W + 80, 120):
            for cy in range(-40, H + 80, 120):
                pts = [(cx + 34 * math.cos(math.pi / 4 * k + (math.pi / 8 if k % 2 else 0)) * (1 if k % 2 == 0 else .55),
                        cy + 34 * math.sin(math.pi / 4 * k + (math.pi / 8 if k % 2 else 0)) * (1 if k % 2 == 0 else .55)) for k in range(16)]
                d.polygon(pts, outline=hl)
    elif corak == 'bulatan':
        for i in range(9):
            d.ellipse([560 - i * 38, 60 - i * 38, 860 + i * 38, 360 + i * 38], outline=hl, width=2)
    else:
        for x in range(-H, W, 28):
            d.line([(x, H), (x + H, 0)], fill=hl, width=2)
    d.rectangle([0, H - 150, W, H], fill=tuple(int(v * .55) for v in warna[1]))
    d.text((40, H - 128), tajuk, font=ImageFont.truetype(F, 40), fill='white')
    d.text((42, H - 70), sub, font=ImageFont.truetype(FR, 22), fill=(230, 240, 235))
    im.save(os.path.join(D, nama), 'JPEG', quality=62, optimize=True)

banner('mesyuarat.jpg', 'Mesyuarat Agung Tahunan', 'Dewan Seminar, Bandar Hilir  ·  gambar contoh', [(18, 94, 74), (8, 52, 44)], 'bintang')
banner('kursus.jpg', 'Kursus Pedagogi Al-Quran', 'Siri bengkel guru takmir  ·  gambar contoh', [(30, 82, 140), (14, 40, 82)], 'garis')
banner('ziarah.jpg', 'Ziarah Kebajikan Ahli', 'Program kebajikan  ·  gambar contoh', [(150, 96, 30), (88, 52, 14)], 'bulatan')
banner('ramadan.jpg', 'Majlis Iftar Bersama Guru', 'Program tahunan  ·  gambar contoh', [(92, 40, 110), (44, 18, 60)], 'bintang')

# Slip bayaran contoh
im = Image.new('RGB', (420, 560), 'white'); d = ImageDraw.Draw(im)
d.rectangle([0, 0, 420, 70], fill=(18, 94, 74)); d.text((20, 22), 'BANK CONTOH BHD', font=ImageFont.truetype(F, 24), fill='white')
y = 100
for k, v in [('Jenis', 'Pindahan Dana'), ('Tarikh', '12/12/2026'), ('Kepada', 'PERTAMA (contoh)'), ('Jumlah', 'RM15.00'), ('No. Rujukan', 'DEMO8842719'), ('Status', 'BERJAYA')]:
    d.text((20, y), k, font=ImageFont.truetype(FR, 18), fill=(90, 90, 90)); d.text((200, y), v, font=ImageFont.truetype(F, 18), fill='black'); y += 50
d.text((20, 500), 'SLIP CONTOH - DATA DEMO', font=ImageFont.truetype(F, 16), fill=(200, 40, 40))
im.save(os.path.join(D, 'slip.jpg'), 'JPEG', quality=60, optimize=True)

# PDF lampiran contoh (surat)
im = Image.new('L', (600, 800), 255); d = ImageDraw.Draw(im)
d.text((40, 40), 'HOSPITAL CONTOH MELAKA', font=ImageFont.truetype(F, 26), fill=0)
d.text((40, 90), 'Surat pengesahan rawatan (DOKUMEN CONTOH DEMO)', font=ImageFont.truetype(FR, 18), fill=0)
for i, t in enumerate(['Dengan ini disahkan pesakit telah dimasukkan ke wad', 'selama 3 hari untuk rawatan dan pemerhatian.', '', 'Dokumen ini rekaan untuk tujuan demo sistem sahaja.']):
    d.text((40, 160 + i * 34), t, font=ImageFont.truetype(FR, 18), fill=0)
im.save(os.path.join(D, 'surat.pdf'), 'PDF', resolution=72)
