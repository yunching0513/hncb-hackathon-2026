#!/usr/bin/env python3
"""Reproducible cutout animation project: FFmpeg + Google's img2webp.

Uses the checked-in transparent per-pose PNG originals. Full atlases are optional
when authoring new crops. No online runtime or paid rendering service is required. Each output is
a 320px transparent loop. PNG posters support reduced motion and static fallback.
Run from any directory: python3 animation/build.py [--only fangzhou-idle]
"""
from pathlib import Path
import argparse
import json
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'companions'
ATLAS = OUT / 'source' / 'companions-atlas.png'
FPS = 24
FRAMES = 48
# The approved production atlas is 1448 × 1086, with visible gaps between rows.
# Use explicit crop windows rather than assuming mathematically equal row heights.
ROWS = [('fangzhou', 0, 378, .80), ('tantan', 383, 319, .88), ('huanhuan', 738, 312, .88)]
MOODS = ['idle', 'happy', 'worried', 'brake']


def run(args):
    subprocess.run([str(a) for a in args], check=True, stdout=subprocess.DEVNULL)


def loop_filter(name, mood):
    """Editable layer/timing graph; all expressions finish on the same pose."""
    chain = []
    source = '[0:v]'
    # 方舟's flame is a separate cutout, anchored to the nozzle. It changes
    # length independently of the cabin, so this is more than moving a picture.
    if name == 'fangzhou':
        chain += ['[0:v]split[bodyin][flamein]',
                  "[bodyin]geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(gte(X,120)*lt(X,216)*gte(Y,246),0,alpha(X,Y))'[body]",
                  "[flamein]crop=96:74:120:246,scale=w=96:h='max(2,round(ih*(0.88+0.12*cos(2*PI*n/6))))':eval=frame[flame]",
                  '[body][flame]overlay=x=120:y=246:format=auto[assembled]']
        source = '[assembled]'
    # 探探's three wheels are independent rotating layers. The cabin is cropped
    # above the axle so the original wheel artwork does not show underneath.
    if name == 'tantan' and mood != 'brake':
        chain += ['[0:v]split=4[cabinIn][wheel1In][wheel2In][wheel3In]',
                  '[cabinIn]crop=320:218:0:0,pad=320:320:0:0:color=black@0[cabin]']
        for i, x in enumerate([54, 133, 209], 1):
            chain += [f"[wheel{i}In]crop=80:80:{x}:209,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte((X-40)*(X-40)+(Y-40)*(Y-40),1521),alpha(X,Y),0)',rotate=angle=2*PI*t:ow=114:oh=114:c=black@0[w{i}]"]
        chain += ['[cabin][w1]overlay=37:192:format=auto[c1]',
                  '[c1][w2]overlay=116:192:format=auto[c2]',
                  '[c2][w3]overlay=192:192:format=auto[assembled]']
        source = '[assembled]'

    if mood == 'happy':
        angle = '.07*sin(2*PI*t)'
        dy = '18-16*abs(sin(PI*t))'
        dx = '22+3*sin(2*PI*t)'
    elif mood == 'worried':
        angle = '.025*sin(4*PI*t)'
        dy = '18+2*sin(2*PI*t)'
        dx = '22+2*sin(6*PI*t)'
    elif mood == 'brake':
        # Pull back, settle, hold a palm up, then return smoothly to loop.
        angle = '-.07*sin(PI*t)*sin(PI*t)'
        dx = '22-12*sin(PI*t)*sin(PI*t)'
        dy = '18+3*sin(PI*t)*sin(PI*t)'
    else:
        angle = '.025*sin(PI*t)'
        dy = '18+5*sin(PI*t)'
        dx = '22+3*sin(PI*t)'
    if name == 'tantan' and mood == 'idle':
        dy = '18+1.3*sin(8*PI*t)'
        dx = '22+5*sin(PI*t)'
        angle = '.008*sin(4*PI*t)'
    if name == 'huanhuan' and mood == 'idle':
        angle = '.055*sin(PI*t)'
        dy = '18+7*sin(PI*t)'
    # Add transparent overscan before rotation to protect antennas, hands, ring.
    chain += [f"{source}scale=276:276,rotate=angle='{angle}':ow=304:oh=304:c=black@0[moving]",
              'color=c=black@0:s=352x352:r=24:d=2,format=rgba[canvas]',
              f"[canvas][moving]overlay=x='{dx}':y='{dy}':format=auto,scale=320:320,format=rgba[out]"]
    return ';\n'.join(chain)


def build(only=None):
    for tool in ['ffmpeg', 'img2webp']:
        if not shutil.which(tool):
            raise SystemExit(f'Missing {tool}. Install FFmpeg and libwebp first.')
    OUT.mkdir(parents=True, exist_ok=True)
    timelines = ROOT / 'animation' / 'timelines'
    timelines.mkdir(exist_ok=True)
    manifest = {'software': ['FFmpeg', 'img2webp (libwebp)'], 'size': [320, 320],
                'fps': FPS, 'frames': FRAMES, 'loop_ms': 2000, 'characters': {}}
    sources = [(name, ATLAS, [(c * 362, y, 362, h) for c in range(4)], scale) for name, y, h, scale in ROWS]
    sources.append(('smalln', OUT / 'source' / 'smalln-atlas.png', [(0, 0, 630, 623), (630, 0, 630, 623), (0, 623, 630, 623), (630, 623, 630, 623)], .46))
    for name, source, positions, scale in sources:
        for column, mood in enumerate(MOODS):
            key = f'{name}-{mood}'
            if only and only != key:
                continue
            png = OUT / f'{key}.png'
            pose = OUT / 'source' / f'{key}.png'
            x, y, w, h = positions[column]
            w2, h2 = round(w * scale), round(h * scale)
            # Clean only nearly invisible alpha specks from generated matte.
            crop = f'crop={w}:{h}:{x}:{y},format=rgba,lut=a=if(lt(val\\,24)\\,0\\,min(255\\,val*255/253)),premultiply=inplace=1,scale={w2}:{h2},unpremultiply=inplace=1,pad=320:320:(ow-iw)/2:(oh-ih)/2:color=black@0,format=rgba'
            if source.exists():
                run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', source,
                     '-vf', crop, '-frames:v', '1', pose])
            elif not pose.exists():
                raise FileNotFoundError(f'Missing editable source pose: {pose}')
            graph = loop_filter(name, mood)
            timeline = timelines / f'{key}.ffscript'
            timeline.write_text(graph + '\n')
            with tempfile.TemporaryDirectory(prefix='hncb-motion-') as work:
                pattern = Path(work) / 'frame-%03d.png'
                run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-loop', '1',
                     '-framerate', str(FPS), '-i', pose, '-filter_complex_script', timeline,
                     '-map', '[out]', '-frames:v', str(FRAMES), '-threads', '2', pattern])
                frames = sorted(Path(work).glob('frame-*.png'))
                # A paused/reduced-motion image has identical framing to frame 1.
                shutil.copy2(frames[0], png)
                args = ['img2webp', '-loop', '0', '-kmin', '0', '-lossy', '-q', '78', '-m', '4']
                # Distribute integer millisecond durations: 32×42 + 16×41 = 2000.
                for i, frame in enumerate(frames):
                    args += ['-d', '41' if i % 3 == 0 else '42', frame]
                webp = OUT / f'{key}.webp'
                run(args + ['-o', webp])
                manifest['characters'].setdefault(name, {})[mood] = {
                    'animated': webp.name, 'poster': png.name, 'bytes': webp.stat().st_size}
            print(f'{key}: {webp.stat().st_size//1024} KiB', flush=True)
    if not only:
        (OUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--only')
    build(parser.parse_args().only)
