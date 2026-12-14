# D5-2c-1 prototype helper: a screenshot as WebP on stdout (quality 82), cut to the first 2400 CSS pixels in height
# (the full chronicle is very long). Usage: python3 -I to-webp.py <png> <device-scale>
import io, sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
im = im.crop((0, 0, im.width, min(im.height, 2400 * int(sys.argv[2]))))
b = io.BytesIO(); im.save(b, 'WEBP', quality=82); sys.stdout.buffer.write(b.getvalue())
