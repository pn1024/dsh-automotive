"""Simple static chart renderer (Pillow) for the research report.

Design language: white background, thin grey gridlines, navy/orange accents,
Microsoft YaHei labels. All geometry is expressed in "logical" units
(W x H, e.g. 1600x900) and oversampled by SS for smooth edges.
"""
from PIL import Image, ImageDraw, ImageFont

FONT_REG = r"C:\Windows\Fonts\msyh.ttc"
FONT_BOLD = r"C:\Windows\Fonts\msyhbd.ttc"
FONT_SONG = r"C:\Windows\Fonts\simsun.ttc"
FONT_HEI = r"C:\Windows\Fonts\simhei.ttf"

NAVY = "#1F3864"
BLUE = "#2E75B6"
MID = "#5B8DB8"
LIGHT = "#9DC3E6"
PALE = "#DEEBF7"
ORANGE = "#C55A11"
GOLD = "#BF9000"
RED = "#C00000"
GREEN = "#4F7942"
GRAY = "#7F7F7F"
LGRAY = "#BFBFBF"
GRID = "#E3E3E3"
INK = "#262626"
SOFT = "#595959"

SS = 2


class Canvas:
    def __init__(self, w=1600, h=900):
        self.w, self.h = w, h
        self.img = Image.new("RGB", (w * SS, h * SS), "white")
        self.d = ImageDraw.Draw(self.img)
        self._fonts = {}
        self.boxes = []

    def font(self, size, bold=False, song=False):
        key = (size, bold, song)
        if key not in self._fonts:
            path = FONT_SONG if song else (FONT_BOLD if bold else FONT_REG)
            self._fonts[key] = ImageFont.truetype(path, int(size * SS), index=0)
        return self._fonts[key]

    # ---------- primitives ----------
    def text(self, x, y, s, size=26, color=INK, anchor="lt", bold=False, song=False):
        self.d.text((x * SS, y * SS), s, font=self.font(size, bold, song),
                    fill=color, anchor=anchor)
        try:
            bb = self.d.textbbox((x * SS, y * SS), s, font=self.font(size, bold, song),
                                 anchor=anchor)
            self.boxes.append((bb[0] / SS, bb[1] / SS, bb[2] / SS, bb[3] / SS, s))
        except Exception:
            pass

    def audit(self, name=""):
        """Report text that leaves the canvas or overlaps another label."""
        issues = []
        for (x0, y0, x1, y1, s) in self.boxes:
            if x0 < -2 or y0 < -2 or x1 > self.w + 2 or y1 > self.h + 2:
                issues.append(f"OUT  [{s[:26]}] bbox=({x0:.0f},{y0:.0f},{x1:.0f},{y1:.0f})")
        for i in range(len(self.boxes)):
            a = self.boxes[i]
            for j in range(i + 1, len(self.boxes)):
                b = self.boxes[j]
                ox = min(a[2], b[2]) - max(a[0], b[0])
                oy = min(a[3], b[3]) - max(a[1], b[1])
                if ox > 3 and oy > 3:
                    issues.append(f"OVL  [{a[4][:18]}] x [{b[4][:18]}] -> {ox:.0f}x{oy:.0f}")
        for s in issues[:24]:
            print("   ", name, s)
        return issues

    def width(self, s, size=26, bold=False):
        f = self.font(size, bold)
        return f.getlength(s) / SS

    def rect(self, x, y, w, h, fill=None, outline=None, lw=2):
        box = [x * SS, y * SS, (x + w) * SS, (y + h) * SS]
        self.d.rectangle(box, fill=fill, outline=outline, width=int(lw * SS))

    def rrect(self, x, y, w, h, fill=None, outline=None, lw=2, r=10):
        box = [x * SS, y * SS, (x + w) * SS, (y + h) * SS]
        self.d.rounded_rectangle(box, radius=r * SS, fill=fill, outline=outline,
                                 width=int(lw * SS))

    def line(self, pts, color=GRID, lw=2, dash=None):
        seq = [(p[0] * SS, p[1] * SS) for p in pts]
        if dash:
            self._dash(seq, color, lw, dash)
        else:
            self.d.line(seq, fill=color, width=int(lw * SS), joint="curve")

    def _dash(self, seq, color, lw, dash):
        on, off = dash[0] * SS, dash[1] * SS
        for (x1, y1), (x2, y2) in zip(seq, seq[1:]):
            dx, dy = x2 - x1, y2 - y1
            dist = (dx * dx + dy * dy) ** 0.5
            if dist == 0:
                continue
            ux, uy = dx / dist, dy / dist
            pos = 0.0
            while pos < dist:
                end = min(pos + on, dist)
                self.d.line([(x1 + ux * pos, y1 + uy * pos),
                             (x1 + ux * end, y1 + uy * end)],
                            fill=color, width=int(lw * SS))
                pos = end + off

    def circle(self, cx, cy, r, fill=None, outline=None, lw=2):
        box = [(cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS]
        self.d.ellipse(box, fill=fill, outline=outline, width=int(lw * SS))

    def diamond(self, cx, cy, r, fill=ORANGE, outline="white", lw=2):
        pts = [(cx * SS, (cy - r) * SS), ((cx + r) * SS, cy * SS),
               (cx * SS, (cy + r) * SS), ((cx - r) * SS, cy * SS)]
        self.d.polygon(pts, fill=fill, outline=outline, width=int(lw * SS))

    def arrow(self, x1, y1, x2, y2, color=GRAY, lw=2, head=7):
        self.line([(x1, y1), (x2, y2)], color=color, lw=lw)
        import math
        ang = math.atan2(y2 - y1, x2 - x1)
        for s in (0.5, -0.5):
            self.line([(x2, y2),
                       (x2 - head * math.cos(ang - s), y2 - head * math.sin(ang - s))],
                      color=color, lw=lw)

    def save(self, path):
        out = self.img.resize((self.w, self.h), Image.LANCZOS)
        out.save(path, "PNG", optimize=True)
        return path

    # ---------- composite helpers ----------
    def hgrid(self, x0, x1, ys, color=GRID, lw=1.5):
        for y in ys:
            self.line([(x0, y), (x1, y)], color=color, lw=lw)

    def legend(self, x, y, items, size=24, gap=18, sw=22, sh=12, color_text=SOFT):
        cx = x
        for label, color in items:
            self.rect(cx, y - sh / 2 + 6, sw, sh, fill=color)
            self.text(cx + sw + 8, y, label, size=size, color=color_text, anchor="lm")
            cx += sw + 8 + self.width(label, size) + gap
        return cx

    def source(self, x, y, s, size=21, color=LGRAY):
        self.text(x, y, s, size=size, color=color)

    def yaxis(self, x, y0, y1, vmax, ticks, fmt="{}", size=23, label_color=SOFT,
              minor=False):
        self.line([(x, y0), (x, y0)], color=LGRAY)
        for t in ticks:
            y = y0 - (y0 - y1) * (t / vmax)
            self.line([(x - 8, y), (x, y)], color=LGRAY, lw=2)
            self.text(x - 14, y, fmt.format(t), size=size, color=label_color, anchor="rm")
        return lambda v: y0 - (y0 - y1) * (v / vmax)