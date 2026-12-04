import sys
sys.path.insert(0,r"C:\Users\Administrator\Desktop\dsh_policy\tools")
import make_figs as m
import chartgen
orig = chartgen.Canvas.save
def save(self, path):
    self.audit(path.split("\\")[-1])
    return orig(self, path)
chartgen.Canvas.save = save
for f in (m.fig1,m.fig2,m.fig3,m.fig4,m.fig5,m.fig6,m.fig7,m.fig8,m.fig9,m.fig10):
    f()
