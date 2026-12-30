"""The role, not the scene or the mood, determines who can record a line."""
from pathlib import Path
import hashlib
import json

HERE = Path(__file__).resolve().parent
ROSTER = json.loads((HERE / 'roster.json').read_text(encoding='utf8'))

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def require(who, service):
    role = ROSTER[who]
    if role['service'] != service:
        raise ValueError(f"{who} belongs to {role['service']}. Refusing to substitute {service}.")
    if 'anchor' in role:
        base, suffix = (HERE / 'cast', '.ogg') if service == 'local' else (HERE.parent / '.cache/score', '.wav')
        if digest(base / (role['voice'] + suffix)) != role['anchor']:
            raise ValueError(f"Reference recording changed for {who}")
        if service == 'local':
            for name, signature in role['sessions'].items():
                if digest(base / (name + suffix)) != signature:
                    raise ValueError(f"Changed expression recording for {who}: {name}")
    return role
