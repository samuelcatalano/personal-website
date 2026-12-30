from work import S
import numpy as np
from scipy.spatial.transform import Rotation as R, Slerp
_o = np.load(S + '/oldclips.npy', allow_pickle=True).item()
N, par, name, clips = (_o['nodes'], _o['par'], _o['name'], _o['clips'])
def world(clip, t):
    out = {}
    def get(i):
        if i in out:
            return out[i]
        x = N[i]
        q = np.array(x.get('rotation', [0, 0, 0, 1.0]))
        p = np.array(x.get('translation', [0, 0, 0.0]))
        d = clips[clip].get(i, {}) if clip else {}
        if 'rotation' in d:
            T, V = d['rotation']
            k = np.clip(np.searchsorted(T, t) - 1, 0, max(len(T) - 2, 0))
            q = V[0] if len(T) == 1 else Slerp(T[k:k + 2], R.from_quat(V[k:k + 2]))(np.clip(t, T[k], T[k + 1])).as_quat()
        if 'translation' in d:
            T, V = d['translation']
            p = np.array([np.interp(t, T, V[:, k]) for k in range(3)])
        r = R.from_quat(q)
        if i in par:
            pr, pp = get(par[i])
            r, p = (pr * r, pr.apply(p) + pp)
        out[i] = (r, p)
        return out[i]
    for i in range(len(N)):
        get(i)
    return out
