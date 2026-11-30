"""Fetch real elevation (Terrarium tiles, AWS open data) and Sentinel-2 true colour
(Earth Search STAC, no auth) for the four stages. Writes public/terrain/*.
Height PNG encodes 16-bit height in R (hi) and G (lo); terrain.json carries min/max metres."""
import io, json, math, os, sys
import numpy as np, requests, rasterio
from PIL import Image
from rasterio.warp import reproject, Resampling, transform_bounds
os.environ['AWS_NO_SIGN_REQUEST'] = 'YES'
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'terrain')
N = 512
SITES = {
  'spin':   dict(lat=39.93,  lon=3.14,    km=12, when=('2024-06-01', '2024-09-15'), note='Cap de Formentor, Mallorca'),
  'roll':   dict(lat=34.84,  lon=-111.78, km=12, when=('2024-04-01', '2024-10-31'), note='Sedona, Arizona'),
  'climb':  dict(lat=45.93,  lon=9.24,    km=12, when=('2023-10-01', '2024-11-10'), note='Madonna del Ghisallo / Lake Como'),
  'summit': dict(lat=45.08,  lon=6.06,    km=12, when=('2024-07-15', '2024-09-30'), note="Alpe d'Huez"),
}
def bbox(s):
    dlat = s['km'] / 111.32 / 2
    dlon = s['km'] / (111.32 * math.cos(math.radians(s['lat']))) / 2
    return (s['lon'] - dlon, s['lat'] - dlat, s['lon'] + dlon, s['lat'] + dlat)
def tile_xy(lon, lat, z):
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
def fetch_dem(b, z=13):
    w, s, e, n = b
    x0, y0 = tile_xy(w, n, z); x1, y1 = tile_xy(e, s, z)
    tx0, ty0, tx1, ty1 = int(x0), int(y0), int(x1), int(y1)
    mosaic = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            r = requests.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{tx}/{ty}.png', timeout=60); r.raise_for_status()
            a = np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(np.float32)
            mosaic[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    crop = Image.fromarray(mosaic).crop(((x0 - tx0) * 256, (y0 - ty0) * 256, (x1 - tx0) * 256, (y1 - ty0) * 256)).resize((N, N), Image.BILINEAR)
    return np.asarray(crop, np.float32)
def fetch_sat(b, when, size):
    q = {"collections": ["sentinel-2-l2a"], "bbox": list(b), "datetime": f"{when[0]}T00:00:00Z/{when[1]}T23:59:59Z",
         "query": {"eo:cloud_cover": {"lt": 10}}, "limit": 30, "sortby": [{"field": "properties.eo:cloud_cover", "direction": "asc"}]}
    items = requests.post('https://earth-search.aws.element84.com/v1/search', json=q, timeout=90).json()['features']
    print('  sentinel candidates:', len(items), file=sys.stderr)
    db = transform_bounds('EPSG:4326', 'EPSG:3857', *b)
    dst_t = rasterio.transform.from_bounds(*db, size, size)
    out = np.zeros((3, size, size), np.uint8)
    used = []
    for it in items:
        arr = np.zeros((3, size, size), np.uint8)
        with rasterio.open(it['assets']['visual']['href']) as src:
            reproject(rasterio.band(src, [1, 2, 3]), arr, dst_transform=dst_t, dst_crs='EPSG:3857', resampling=Resampling.bilinear)
        valid = arr.max(axis=0) > 0
        fill = (out.max(axis=0) == 0) & valid
        if fill.sum() == 0: continue
        out[:, fill] = arr[:, fill]; used.append(it['id'])
        if (out.max(axis=0) == 0).mean() < 0.002: break
    print('  used scenes:', used, file=sys.stderr)
    return out
meta = {}
for key, s in SITES.items():
    print(key, s['note'], file=sys.stderr)
    b = bbox(s)
    h = fetch_dem(b)
    h = np.maximum(h, 0)  # clamp sea
    hmin, hmax = float(h.min()), float(h.max())
    centre = float(h[N // 2, N // 2])
    q = np.clip((h - hmin) / max(hmax - hmin, 1) * 65535, 0, 65535).astype(np.uint32)
    rgb = np.stack([q >> 8, q & 255, np.zeros_like(q)], axis=-1).astype(np.uint8)
    Image.fromarray(rgb).save(os.path.join(OUT, f'{key}_h.png'))
    sat = fetch_sat(b, s['when'], N * 2)
    Image.fromarray(np.moveaxis(sat, 0, -1)).save(os.path.join(OUT, f'{key}_c.jpg'), quality=86)
    meta[key] = dict(min=hmin, max=hmax, centre=centre, km=s['km'], note=s['note'], bbox=b)
    print(f'  h {hmin:.0f}..{hmax:.0f} m, centre {centre:.0f} m', file=sys.stderr)
json.dump(meta, open(os.path.join(OUT, 'terrain.json'), 'w'), indent=1)
print('done', file=sys.stderr)
