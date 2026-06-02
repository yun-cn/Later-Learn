"""Generate PNG icons for the Learn Later Chrome extension."""

import struct
import zlib
import math


def create_png(size):
    """Create a minimal PNG with an indigo bookmark icon."""

    def rgba(r, g, b, a=255):
        return (r, g, b, a)

    # Color palette
    BG = rgba(99, 102, 241, 255)        # indigo-500
    DARK = rgba(55, 48, 163, 255)       # indigo-800
    WHITE = rgba(255, 255, 255, 255)
    TRANS = rgba(0, 0, 0, 0)

    pixels = []
    cx = size / 2
    cy = size / 2
    r = size * 0.44

    for y in range(size):
        row = []
        for x in range(size):
            dx = x - cx + 0.5
            dy = y - cy + 0.5
            dist = math.sqrt(dx * dx + dy * dy)

            if dist > r:
                row.append(TRANS)
                continue

            # Draw circle background
            color = BG

            # Draw a simple book / bookmark icon in white
            # Bookmark shape: rectangle with a V-notch at the bottom
            bw = size * 0.32   # bookmark width
            bh = size * 0.44   # bookmark height
            bx1 = cx - bw / 2
            bx2 = cx + bw / 2
            by1 = cy - bh / 2 - size * 0.02
            by2 = cy + bh / 2 - size * 0.02
            notch_depth = size * 0.12

            px = x + 0.5
            py = y + 0.5

            in_rect = bx1 <= px <= bx2 and by1 <= py <= by2

            if in_rect:
                # V-notch at bottom
                mid = cx
                t = (py - (by2 - notch_depth)) / notch_depth
                if t > 0:
                    left_edge = mid - (bw / 2) * (1 - t)
                    right_edge = mid + (bw / 2) * (1 - t)
                    if px < left_edge or px > right_edge:
                        color = BG
                    else:
                        color = WHITE
                else:
                    color = WHITE
            # Thin horizontal lines to suggest text
            line_color = rgba(180, 180, 230, 200)
            if in_rect:
                for lf in [0.28, 0.44, 0.60]:
                    ly = by1 + (by2 - by1) * lf
                    if abs(py - ly) < size * 0.025:
                        if color == WHITE:
                            color = rgba(180, 175, 230, 200)

            row.append(color)
        pixels.append(row)

    return encode_png(pixels, size, size)


def encode_png(pixels, width, height):
    def write_chunk(chunk_type, data):
        chunk_len = len(data)
        chunk = struct.pack(">I", chunk_len) + chunk_type + data
        crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
        return chunk + struct.pack(">I", crc)

    # IHDR
    ihdr_data = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    ihdr = write_chunk(b"IHDR", ihdr_data)

    # IDAT
    raw = b""
    for row in pixels:
        raw += b"\x00"  # filter type None
        for r, g, b, a in row:
            raw += bytes([r, g, b, a])
    compressed = zlib.compress(raw, 9)
    idat = write_chunk(b"IDAT", compressed)

    # IEND
    iend = write_chunk(b"IEND", b"")

    return b"\x89PNG\r\n\x1a\n" + ihdr + idat + iend


import os

out_dir = os.path.join(os.path.dirname(__file__), "icons")
os.makedirs(out_dir, exist_ok=True)

for size in [16, 48, 128]:
    png_data = create_png(size)
    path = os.path.join(out_dir, f"icon{size}.png")
    with open(path, "wb") as f:
        f.write(png_data)
    print(f"Created {path} ({len(png_data)} bytes)")
