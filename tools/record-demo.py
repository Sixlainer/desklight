"""Record the bar's display while the app is driven through the bar's HTTP API.

    python3 tools/record-demo.py <bar address> <output folder>

Launches the app, turns the wheel and presses the buttons the way a person would,
and writes one folder of PPM frames per scene. The app must be set up: the lights
named in its settings really are dimmed, tuned and switched off and on.
"""

import base64
import os
import sys
import threading
import time
import urllib.request

ADDR, OUT = sys.argv[1], sys.argv[2]
APP = "io.github.sixlainer.desklight"
FPS = 15
W, H = 72, 16


def post(path):
    request = urllib.request.Request(f"http://{ADDR}/api/{path}", method="POST")
    try:
        urllib.request.urlopen(request, timeout=5).read()
    except OSError as err:
        print(f"{path}: {err}")


def grab():
    raw = urllib.request.urlopen(f"http://{ADDR}/api/screen?display=0", timeout=5).read()
    bgr = base64.b64decode(raw)[: W * H * 3]
    rgb = bytearray(len(bgr))
    rgb[0::3], rgb[1::3], rgb[2::3] = bgr[2::3], bgr[1::3], bgr[0::3]
    return bytes(rgb)


shots = []
marks = []
done = False
start = time.time()


def watch():
    while not done:
        try:
            shots.append((time.time() - start, grab()))
        except OSError:
            time.sleep(0.05)


def key(name, times=1, gap=0.22):
    for _ in range(times):
        post(f"input?key={name}")
        time.sleep(gap)


def scene(name):
    marks.append((name, time.time() - start))


post(f"apps/launch?app_id={APP}")
time.sleep(4)
threading.Thread(target=watch, daemon=True).start()
time.sleep(1)

scene("bright")
key("down", 5)
time.sleep(0.6)
key("up", 13)
time.sleep(0.8)
key("down", 6)
time.sleep(1.2)

scene("warm")
key("ok")
time.sleep(1.0)
key("up", 12)
time.sleep(0.8)
key("down", 16)
time.sleep(0.8)
key("up", 5)
time.sleep(1.2)
key("ok")
time.sleep(0.8)

scene("power")
time.sleep(0.6)
key("start")
time.sleep(2.0)
key("start")
time.sleep(2.0)

scene("end")
done = True
time.sleep(0.3)
post("apps/quit")

for (name, begin), (_, end) in zip(marks, marks[1:]):
    folder = os.path.join(OUT, name)
    os.makedirs(folder, exist_ok=True)
    count, index = 0, 0
    while index < len(shots) and shots[index][0] < begin:
        index += 1
    while begin + count / FPS <= end and index < len(shots):
        while index + 1 < len(shots) and shots[index + 1][0] <= begin + count / FPS:
            index += 1
        with open(os.path.join(folder, f"f{count:04d}.ppm"), "wb") as f:
            f.write(b"P6\n%d %d\n255\n" % (W, H) + shots[index][1])
        count += 1
    print(f"{name}: {count} frames")
print(f"{len(shots)} shots in {shots[-1][0]:.1f} s")
