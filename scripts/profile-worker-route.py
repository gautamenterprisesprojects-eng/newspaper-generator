from pathlib import Path
p=Path('scripts/profile-sandbox.cjs');s=p.read_text(encoding='utf8');old="const file=u.pathname.startsWith('/fonts/')?";assert old in s;s=s.replace(old,"const file=u.pathname.endsWith('/sandbox-worker/compose.js')?path.join(out,'compose-worker.js'):u.pathname.startsWith('/fonts/')?");p.write_text(s,encoding='utf8')
