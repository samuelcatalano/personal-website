import math, numpy as np, os, sys
import ras
D, FOV = (3.1192049980163574, 0.3490658503988659)
def staged(az, size):
    return ras.Cam(az, size, size, size / 2 / (math.tan(FOV / 2) * D), (0, 0, 0), D)
