from pptx import Presentation
from pptx.util import Emu
import sys

path = r'C:\Users\Administrator\Desktop\投研比赛\汽车板块盈利路径研究-投研比赛汇报.pptx'
out = []
P = out.append
p = Presentation(path)
P(f'slides={len(p.slides)} size={p.slide_width}x{p.slide_height}')


def walk(shapes, depth=0):
    for sh in shapes:
        pad = '  ' * depth
        t = ''
        if sh.has_text_frame:
            t = sh.text_frame.text.replace('\n', ' / ')
        P(f'{pad}[{sh.shape_type}] {sh.name} {t}')
        if sh.shape_type == 6:  # group
            walk(sh.shapes, depth + 1)
        if getattr(sh, 'has_table', False) and sh.has_table:
            for r in sh.table.rows:
                P(pad + '  TBL| ' + ' | '.join(c.text.replace('\n', ' ') for c in r.cells))
        if getattr(sh, 'has_chart', False) and sh.has_chart:
            ch = sh.chart
            P(pad + f'  CHART type={ch.chart_type}')
            try:
                for pl in ch.plots:
                    P(pad + '   cats=' + str(list(pl.categories)))
                    for s in pl.series:
                        P(pad + f'   series[{s.name}]=' + str(list(s.values)))
            except Exception as e:
                P(pad + '   chart err ' + str(e))


for i, s in enumerate(p.slides):
    P(f'\n===== SLIDE {i+1} =====')
    walk(s.shapes)

with open(r'C:\Users\Administrator\Desktop\dsh_policy\work\pptx.txt', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out))
print('ok', len(out))