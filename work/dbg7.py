import sys
sys.path.insert(0,r"C:\Users\Administrator\Desktop\dsh_policy\tools")
import chartgen, make_figs as m
orig = chartgen.Canvas.save
def save(self, path):
    if "fig7" in path:
        for b in self.boxes:
            if "168" in b[4] or "庆铃" in b[4] or "-7.13" in b[4]:
                print(b)
    return orig(self, path)
chartgen.Canvas.save = save
m.fig7()
