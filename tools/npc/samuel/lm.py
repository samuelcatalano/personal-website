# 478 face points of a picture (pixels, z in the same scale). lm(img_rgb) -> (478,3) or None
import os
os.environ.setdefault('GLOG_minloglevel', '3')
os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '3')
import numpy as np, mediapipe as mp
_m = None
def lm(img):
    global _m
    if _m is None:
        _m = mp.solutions.face_mesh.FaceMesh(static_image_mode=True, max_num_faces=1, refine_landmarks=True, min_detection_confidence=0.3)
    r = _m.process(np.ascontiguousarray(img))
    if not r.multi_face_landmarks:
        return None
    h, w = img.shape[:2]
    return np.array([[p.x * w, p.y * h, p.z * w] for p in r.multi_face_landmarks[0].landmark])
