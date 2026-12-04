#!/usr/bin/env python3
"""Export four 12-second seamless emotion loops with FFmpeg and libwebp.

Uses the checked-in per-pose PNGs and FFmpeg motion graphs. Produces individual
MP4 / GIF / transparent WebP files, a four-character film and a delivery ZIP.
No generative repainting is performed during rendering.
"""
from pathlib import Path
import argparse
import json
import os
import shutil
import subprocess
import tempfile
import zipfile
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
CHARACTERS = [('smalln', '小n', '陪你安心前進'), ('fangzhou', '方舟', '房子太空船'), ('tantan', '探探', '居住探勘車'), ('huanhuan', '環環', '有家的小星球')]
MOODS = [('idle', '待機'), ('happy', '開心'), ('worried', '擔心'), ('brake', '安心煞車')]
FPS, SECONDS, FRAMES = 24, 12, 288
FONT = Path('/System/Library/Fonts/STHeiti Medium.ttc')


def run(args):
    subprocess.run([str(x) for x in args], check=True, stdout=subprocess.DEVNULL)


def ff(*args):
    run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args])


def backdrops(folder, kind, name='', role=''):
    """Render exact typography on fresh canvases; character art stays untouched."""
    folder.mkdir()
    size = {'portrait': (640,720), 'gif': (320,320), 'showcase': (1080,1080)}[kind]
    paths = []
    for i, (_, phase) in enumerate(MOODS):
        image = Image.new('RGBA', size, '#faf8f3')
        draw = ImageDraw.Draw(image)
        def put(value, x, y, fontsize, color='#24323f'):
            draw.text((x,y), value, font=ImageFont.truetype(str(FONT),fontsize), fill=color)
        if kind == 'portrait':
            put(name,48,24,38); put(role,48,78,18,'#597180'); put(phase,48,636,22,'#36799a')
            put('CONTINUOUS LOOP  /  12s  /  24fps',48,688,12,'#71838c')
        elif kind == 'gif':
            put(name,16,10,18); put(phase,16,293,12,'#36799a')
        else:
            put('居住安心導航｜四位夥伴的日常',44,30,34)
            put('待機 → 開心 → 擔心 → 安心煞車 → 回到待機',44,84,19,'#597180')
            for j, (_, label, subtitle) in enumerate(CHARACTERS):
                x,y = 58+(j%2)*540, 498+(j//2)*446
                put(label,x,y,28);put(subtitle,x,y+38,15,'#597180')
            put(phase,44,1038,20,'#36799a')
        path = folder / f'phase-{i}.png'
        image.save(path); paths.append(path)
    for frame in range(FRAMES):
        os.link(paths[min(frame//72,3)], folder / f'{frame+1:03d}.png')
    return folder / '%03d.png'


def export(destination):
    for tool in ['ffmpeg', 'img2webp']:
        if not shutil.which(tool):
            raise SystemExit(f'Missing {tool}. Install FFmpeg and libwebp.')
    if not FONT.exists():
        raise SystemExit(f'Set FONT to an installed Chinese font: {FONT}')
    destination.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='hncb-continuous-') as tmp:
        work = Path(tmp)
        continuous = {}
        for key, name, role in CHARACTERS:
            avatar = work / key
            avatar.mkdir()
            for mood, _ in MOODS:
                folder = avatar / mood
                folder.mkdir()
                ff('-loop', '1', '-framerate', FPS, '-i', ROOT / f'assets/companions/source/{key}-{mood}.png',
                   '-filter_complex_script', ROOT / f'animation/timelines/{key}-{mood}.ffscript',
                   '-map', '[out]', '-frames:v', '78', '-threads', '2', folder / '%03d.png')
            inputs = []
            for mood in ['idle', 'happy', 'worried', 'brake', 'idle']:
                inputs += ['-framerate', str(FPS), '-i', str(avatar / mood / '%03d.png')]
            graph = [f'[{i}:v]format=gbrap,premultiply=inplace=1[v{i}]' for i in range(5)]
            for i in range(1, 5):
                a = 'v0' if i == 1 else f'x{i-1}'
                graph.append(f'[{a}][v{i}]xfade=transition=fade:duration=0.25:offset={i*3}[x{i}]')
            graph.append('[x4]trim=start=0.25:end=12.25,setpts=PTS-STARTPTS,unpremultiply=inplace=1,format=rgba[loop]')
            frames = avatar / 'continuous'
            frames.mkdir()
            ff(*inputs, '-filter_complex', ';'.join(graph), '-map', '[loop]', '-frames:v', FRAMES, '-threads', '2', frames / '%03d.png')
            continuous[key] = frames
            video_bg = backdrops(avatar / 'video-bg', 'portrait', name, role)
            video = '[0:v]format=gbrap,premultiply=inplace=1,scale=640:640:flags=lanczos,unpremultiply=inplace=1,format=rgba[art];[1:v][art]overlay=x=0:y=44:format=auto,format=yuv420p[video]'
            ff('-framerate', FPS, '-i', frames / '%03d.png', '-framerate', FPS, '-i', video_bg, '-filter_complex', video, '-map', '[video]',
               '-frames:v', FRAMES, '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-movflags', '+faststart', '-an', destination / f'{key}-continuous.mp4')
            gif_bg = backdrops(avatar / 'gif-bg', 'gif', name, role)
            gif = '[1:v][0:v]overlay=0:0:format=auto,fps=12,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a[gif]'
            ff('-framerate', FPS, '-i', frames / '%03d.png', '-framerate', FPS, '-i', gif_bg, '-filter_complex', gif, '-map', '[gif]', '-loop', '0', destination / f'{key}-continuous.gif')
            args = ['img2webp', '-loop', '0', '-kmin', '0', '-lossy', '-q', '72', '-m', '4']
            for i, path in enumerate(sorted(frames.glob('*.png'))):
                args += ['-d', '41' if i % 3 == 0 else '42', str(path)]
            run(args + ['-o', str(destination / f'{key}-continuous.webp')])
            print(f'EXPORTED {name}: MP4 / GIF / transparent WebP', flush=True)
        inputs = []
        for key, _, _ in CHARACTERS:
            inputs += ['-framerate', str(FPS), '-i', str(continuous[key] / '%03d.png')]
        inputs += ['-framerate', str(FPS), '-i', str(backdrops(work / 'showcase-bg', 'showcase'))]
        graph = ['[4:v]format=rgba[canvas]']
        for i, (key, name, role) in enumerate(CHARACTERS):
            x, y = (20 + (i % 2) * 540), (104 + (i // 2) * 446)
            graph += [f'[{i}:v]format=gbrap,premultiply=inplace=1,scale=500:500:flags=lanczos,unpremultiply=inplace=1,format=rgba[a{i}]',
                      f'[{"canvas" if i == 0 else "c"+str(i-1)}][a{i}]overlay={x}:{y}:format=auto[c{i}]']
        graph.append('[c3]format=yuv420p[film]')
        ff(*inputs, '-filter_complex', ';'.join(graph), '-map', '[film]', '-frames:v', FRAMES, '-c:v', 'libx264',
           '-preset', 'fast', '-crf', '18', '-movflags', '+faststart', '-an', destination / 'four-companions-continuous.mp4')
    info = {'duration_seconds': SECONDS, 'fps': FPS, 'frames': FRAMES, 'transition_seconds': .25,
            'sequence': [m[0] for m in MOODS] + ['idle'], 'characters': [c[0] for c in CHARACTERS],
            'formats': {'mp4': '640x720 H.264, opaque warm background', 'gif': '320x320 12fps looping preview', 'webp': '320x320 24fps transparent looping asset', 'showcase': '1080x1080 H.264'}}
    (destination / 'manifest.json').write_text(json.dumps(info, ensure_ascii=False, indent=2))
    (destination / 'README.txt').write_text('四位角色連續動畫\n每隻12秒：待機→開心→擔心→安心煞車→回到待機。\nMP4適合播放、簡報與分享；GIF可循環預覽；WebP保留透明背景，適合放進程式。\n畫面轉場0.25秒，結尾接回開頭。原始角色動作由FFmpeg製作。\n', encoding='utf-8')
    archive = destination / 'Four-Companions-Continuous-Animations.zip'
    with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED) as z:
        for path in sorted(destination.iterdir()):
            if path.is_file() and path != archive:
                z.write(path, path.name)
    print('BUNDLE=' + str(archive.resolve()), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT.parent / 'outputs' / 'hncb-continuous')
    export(parser.parse_args().output.resolve())
