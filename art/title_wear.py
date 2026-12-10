"""
Paints the wear laid over the game title's cream paint: a square tile that repeats without a seam, transparent where
the paint is clean, with dull grey patches, drips, grain and scratches. Writes art/title_wear.png; export it with
the command in AGENTS.md. Needs numpy and Pillow: python3 art/title_wear.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

SIZE = 512  # the tile's side in pixels, about the title's size at 88 px across six letters
STRENGTH = 0.5  # how worn the paint is, from 0 (clean) to 1
SEED = 7  # the same seed always paints the same tile
OUT = Path(__file__).with_name('title_wear.png')

frequency_y = np.fft.fftfreq(SIZE)[:, None]
frequency_x = np.fft.fftfreq(SIZE)[None, :]


def smoothed_noise(spread_x, spread_y, seed):
    """Noise blurred by spread_x and spread_y pixels, wrapping at the edges so the tile repeats; from 0 to 1."""
    noise = np.random.default_rng(seed).standard_normal((SIZE, SIZE))
    kernel = np.exp(-2 * np.pi ** 2 * ((frequency_x * spread_x) ** 2 + (frequency_y * spread_y) ** 2))
    smoothed = np.real(np.fft.ifft2(np.fft.fft2(noise) * kernel))
    return (smoothed - smoothed.min()) / (smoothed.max() - smoothed.min())


def smoothstep(low, high, value):
    """0 below low, 1 above high, an S-curve between."""
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def scratches(rng):
    """Thin straight scratches, mostly leaning a little downhill, drawn nine times over so they wrap."""
    picture = Image.new('L', (SIZE, SIZE), 0)
    draw = ImageDraw.Draw(picture)
    for _ in range(70):
        x, y = rng.random(2) * SIZE
        angle = rng.normal(0.25, 0.5)
        length = rng.uniform(15, 90)
        end_x, end_y = x + np.cos(angle) * length, y + np.sin(angle) * length
        shade = int(rng.uniform(90, 230))
        for offset_x in (-SIZE, 0, SIZE):
            for offset_y in (-SIZE, 0, SIZE):
                draw.line((x + offset_x, y + offset_y, end_x + offset_x, end_y + offset_y), fill=shade, width=1)
    return np.asarray(picture, dtype=float) / 255


def main():
    """Paints the tile layer by layer, each over the last, and saves it."""
    rng = np.random.default_rng(SEED)
    mottle = 0.6 * smoothed_noise(40, 40, 1) + 0.3 * smoothed_noise(12, 12, 2) + 0.1 * smoothed_noise(3, 3, 3)
    drips = smoothed_noise(1.5, 60, 4)
    grain = rng.random((SIZE, SIZE))
    scratched = scratches(rng)

    layers = [
        ((128, 126, 118), smoothstep(0.62 - 0.12 * STRENGTH, 0.85, mottle) * (0.35 + 0.35 * STRENGTH)),  # dull patches
        ((92, 88, 80), smoothstep(0.6, 0.95, drips) * 0.35 * STRENGTH),  # drips down the letters
        ((70, 66, 60), (grain > 1 - 0.12 * STRENGTH) * 0.35),  # grain
        ((48, 45, 40), scratched * (0.25 + 0.55 * STRENGTH)),  # scratches
    ]
    color = np.zeros((SIZE, SIZE, 3))
    alpha = np.zeros((SIZE, SIZE))
    for rgb, layer_alpha in layers:
        color = color * (1 - layer_alpha[..., None]) + np.array(rgb) * layer_alpha[..., None]
        alpha = alpha * (1 - layer_alpha) + layer_alpha

    tile = np.zeros((SIZE, SIZE, 4))
    tile[..., :3] = color / np.maximum(alpha[..., None], 1e-6)  # premultiplied back to plain colour
    tile[..., 3] = alpha * 255
    Image.fromarray(tile.clip(0, 255).astype(np.uint8), 'RGBA').save(OUT, optimize=True)


if __name__ == '__main__':
    main()
