// z-buffer rasteriser: nearest triangle and barycentrics per pixel. xy in pixels (centres at +.5), z larger = nearer.
#include <math.h>
#include <stdint.h>
void raster(const float* xy, const float* z, const int64_t* tri, int64_t nt, int W, int H, float* zb, int32_t* id, float* bary) {
  for (int64_t t = 0; t < nt; t++) {
    const int64_t a = tri[3*t], b = tri[3*t+1], c = tri[3*t+2];
    const double ax = xy[2*a], ay = xy[2*a+1], bx = xy[2*b], by = xy[2*b+1], cx = xy[2*c], cy = xy[2*c+1];
    const double area = (bx-ax)*(cy-ay) - (cx-ax)*(by-ay); if (fabs(area) < 1e-12) continue;
    int x0 = (int)floor(fmin(ax, fmin(bx, cx)) - .5), x1 = (int)ceil(fmax(ax, fmax(bx, cx)) - .5), y0 = (int)floor(fmin(ay, fmin(by, cy)) - .5), y1 = (int)ceil(fmax(ay, fmax(by, cy)) - .5);
    if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 > W-1) x1 = W-1; if (y1 > H-1) y1 = H-1;
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
      const double px = x + .5, py = y + .5, w0 = ((bx-px)*(cy-py) - (cx-px)*(by-py)) / area, w1 = ((cx-px)*(ay-py) - (ax-px)*(cy-py)) / area, w2 = 1 - w0 - w1;
      if (w0 < -1e-9 || w1 < -1e-9 || w2 < -1e-9) continue;
      const float d = (float)(w0*z[a] + w1*z[b] + w2*z[c]); const int64_t i = (int64_t)y*W + x;
      if (d > zb[i]) { zb[i] = d; id[i] = (int32_t)t; bary[2*i] = (float)w0; bary[2*i+1] = (float)w1; }
    }
  }
}
