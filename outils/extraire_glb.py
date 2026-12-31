"""Garde quelques pièces d'un .glb groupé (fichiers créés pour ce projet dans Blender).
Usage : python outils/extraire_glb.py source.glb sortie.glb piece1 piece2 …"""
import json, struct, sys
src, dst, noms = sys.argv[1], sys.argv[2], sys.argv[3:]
b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); binaire = b[20 + n + 8:]
garde = [o for o in j['nodes'] if o['name'].rsplit('_LOD', 1)[0] in noms and '_LOD' in o['name']]
assert {o['name'].rsplit('_LOD', 1)[0] for o in garde} == set(noms), 'pièce absente'
out, vues, acces, mailles = bytearray(), [], [], []
cv, ca, cm = {}, {}, {}
def vue(i):
    if i not in cv:
        v = dict(j['bufferViews'][i]); d = binaire[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        while len(out) % 4: out.append(0)
        v['byteOffset'] = len(out); v['buffer'] = 0; out.extend(d); cv[i] = len(vues); vues.append(v)
    return cv[i]
def acc(i):
    if i not in ca:
        a = dict(j['accessors'][i]); a['bufferView'] = vue(a['bufferView']); ca[i] = len(acces); acces.append(a)
    return ca[i]
for o in garde:
    m = o['mesh']
    if m not in cm:
        M = json.loads(json.dumps(j['meshes'][m]))
        for p in M['primitives']: p['attributes'] = {k: acc(v) for k, v in p['attributes'].items()}; p['indices'] = acc(p['indices'])
        cm[m] = len(mailles); mailles.append(M)
    o['mesh'] = cm[m]
for im in j.get('images', []): im['bufferView'] = vue(im['bufferView'])
while len(out) % 4: out.append(0)
j.update(nodes=garde, meshes=mailles, accessors=acces, bufferViews=vues, buffers=[{'byteLength': len(out)}], scene=0, scenes=[{'nodes': list(range(len(garde)))}])
t = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); t += b' ' * (-len(t) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(out)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(out), 0x004E4942) + bytes(out))
print(dst, 28 + len(t) + len(out), 'octets')
