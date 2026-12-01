"""Read-only animation integrity checks. Requires Pillow; does not edit images."""
from pathlib import Path
from PIL import Image
import hashlib
import json

root = Path(__file__).resolve().parents[1] / 'assets' / 'companions'
manifest = json.loads((root / 'manifest.json').read_text())
count = total = 0
for name, moods in manifest['characters'].items():
    for mood, spec in moods.items():
        path = root / spec['animated']
        image = Image.open(path)
        assert image.size == (320, 320), path
        assert image.n_frames == 48, path
        durations, hashes = [], set()
        for frame in range(image.n_frames):
            image.seek(frame)
            rgba = image.convert('RGBA')
            durations.append(image.info.get('duration', 0))
            hashes.add(hashlib.sha256(rgba.tobytes()).hexdigest())
            alpha = rgba.getchannel('A')
            box = alpha.getbbox()
            assert box and box[0] > 0 and box[1] > 0 and box[2] < 320 and box[3] < 320, (path, frame, box)
            assert alpha.getpixel((0, 0)) == 0, (path, frame)
        assert sum(durations) == 2000, (path, sum(durations))
        # Symmetric settling motions deliberately reuse positions in the loop.
        assert len(hashes) >= 12, (path, len(hashes))
        poster = Image.open(root / spec['poster'])
        assert poster.size == image.size, path
        image.seek(0)
        assert poster.getchannel('A').getbbox() == image.convert('RGBA').getchannel('A').getbbox(), path
        total += path.stat().st_size
        count += 1
print(f'PASS: {count} transparent loops, 48 frames each, 2000ms, real frame differences, no clipped borders, matching static framing. {total/1024/1024:.2f} MiB animated assets.')
