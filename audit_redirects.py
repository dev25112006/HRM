import pathlib
root = pathlib.Path(r'apps/web/src')
for p in root.rglob('*.tsx'):
    try:
        text = p.read_text(encoding='utf-8', errors='ignore')
    except Exception:
        continue
    for i, line in enumerate(text.splitlines(), 1):
        if 'router.' in line or 'window.location' in line or 'redirect' in line.lower():
            print(f'{p}:{i}: {line.strip()}')
