#!/usr/bin/env python3
"""Packs the KayKit (CC0, Kay Lousberg) models Village RPG uses into a few small GLB files.

Usage:  python3 -I tools/build_kay_assets.py <dir holding the unzipped packs> <output dir>

* characters   copied unchanged (Knight, Mage, Barbarian, Rogue, Rogue_Hooded, Ranger, four skeletons)
* anim.glb     one skeleton and ~70 clips picked from the Rig_Medium packs; only rotation
               tracks and the hips translation are kept (the bind pose gives the rest)
* weapons.glb  one scene per weapon; nature.glb and resources.glb one scene per model
The inputs are untrusted archives: this script only reads them as data.
"""
import json
import os
import struct
import sys


def read_glb(path):
    d = open(path, 'rb').read()
    assert d[:4] == b'glTF'
    jl = struct.unpack('<I', d[12:16])[0]
    js = json.loads(d[20:20 + jl])
    off = 20 + jl
    bl = struct.unpack('<I', d[off:off + 4])[0]
    return js, d[off + 8:off + 8 + bl]


def read_gltf(path):
    js = json.load(open(path))
    base = os.path.dirname(path)
    buf = b''.join(open(os.path.join(base, b['uri']), 'rb').read() for b in js['buffers'])
    assert len(js['buffers']) == 1
    return js, buf


def write_glb(path, js, binary):
    while len(binary) % 4:
        binary += b'\0'
    js['buffers'] = [{'byteLength': len(binary)}]
    j = json.dumps(js, separators=(',', ':')).encode()
    while len(j) % 4:
        j += b' '
    out = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(j) + 8 + len(binary))
    out += struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(binary), b'BIN\0') + binary
    open(path, 'wb').write(out)


class Packer:
    def __init__(self):
        self.js = {'asset': {'version': '2.0'}, 'scenes': [], 'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': [], 'textures': [], 'images': [], 'samplers': []}
        self.bin = b''
        self.images = {}
        self.seen = {}

    def view(self, data, extra=None):
        key = (data, tuple(sorted((extra or {}).items())))
        if key in self.seen:
            return self.seen[key]
        self.seen[key] = len(self.js['bufferViews'])
        while len(self.bin) % 4:
            self.bin += b'\0'
        v = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)}
        if extra:
            v.update(extra)
        self.bin += data
        self.js['bufferViews'].append(v)
        return len(self.js['bufferViews']) - 1

    def add_model(self, name, js, buf, imgdir=None):
        """Copies one glTF into the pack as its own scene called `name`."""
        o = self.js
        vmap, amap, imap, tmap, mmap, smap = {}, {}, {}, {}, {}, {}
        for i, v in enumerate(js.get('bufferViews', [])):
            nv = {k: v[k] for k in ('byteLength', 'byteStride', 'target') if k in v}
            vmap[i] = self.view(buf[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']], {k: nv[k] for k in nv if k != 'byteLength'})
        for i, a in enumerate(js.get('accessors', [])):
            na = dict(a)
            if 'bufferView' in na:
                na['bufferView'] = vmap[na['bufferView']]
            o['accessors'].append(na)
            amap[i] = len(o['accessors']) - 1
        for i, im in enumerate(js.get('images', [])):
            if 'uri' in im:
                data = open(os.path.join(imgdir, im['uri']), 'rb').read()
            else:
                v = js['bufferViews'][im['bufferView']]
                data = buf[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
            if data not in self.images:
                self.images[data] = len(o['images'])
                o['images'].append({'bufferView': self.view(data), 'mimeType': im.get('mimeType', 'image/png')})
            imap[i] = self.images[data]
        for i, s in enumerate(js.get('samplers', [])):
            o['samplers'].append(s)
            smap[i] = len(o['samplers']) - 1
        for i, t in enumerate(js.get('textures', [])):
            nt = dict(t)
            nt['source'] = imap[t['source']]
            if 'sampler' in t:
                nt['sampler'] = smap[t['sampler']]
            o['textures'].append(nt)
            tmap[i] = len(o['textures']) - 1
        for i, m in enumerate(js.get('materials', [])):
            nm = json.loads(json.dumps(m))
            pbr = nm.get('pbrMetallicRoughness', {})
            if 'baseColorTexture' in pbr:
                pbr['baseColorTexture']['index'] = tmap[pbr['baseColorTexture']['index']]
            o['materials'].append(nm)
            mmap[i] = len(o['materials']) - 1
        pmap = {}
        for i, me in enumerate(js.get('meshes', [])):
            nme = json.loads(json.dumps(me))
            for p in nme['primitives']:
                p['attributes'] = {k: amap[v] for k, v in p['attributes'].items()}
                if 'indices' in p:
                    p['indices'] = amap[p['indices']]
                if 'material' in p:
                    p['material'] = mmap[p['material']]
            o['meshes'].append(nme)
            pmap[i] = len(o['meshes']) - 1
        nmap = {}
        base = len(o['nodes'])
        for i, n in enumerate(js['nodes']):
            nn = dict(n)
            if 'mesh' in nn:
                nn['mesh'] = pmap[nn['mesh']]
            if 'children' in nn:
                nn['children'] = [c + base for c in nn['children']]
            o['nodes'].append(nn)
        sc = js['scenes'][js.get('scene', 0)]
        o['scenes'].append({'name': name, 'nodes': [n + base for n in sc['nodes']]})

    def save(self, path):
        for k in ('textures', 'images', 'samplers', 'materials', 'meshes'):
            if not self.js[k]:
                del self.js[k]
        write_glb(path, self.js, self.bin)


# --------------------------------------------------------------------- animations
KEEP = {
    'General': ['Death_A', 'Death_B', 'Hit_A', 'Hit_B', 'Idle_A', 'Idle_B', 'Interact', 'PickUp', 'Use_Item'],
    'MovementBasic': ['Walking_A', 'Walking_B', 'Running_A', 'Running_B'],
    'MovementAdvanced': ['Dodge_Forward', 'Dodge_Backward', 'Dodge_Left', 'Dodge_Right', 'Walking_Backwards'],
    'CombatMelee': ['Melee_1H_Attack_Chop', 'Melee_1H_Attack_Slice_Diagonal', 'Melee_1H_Attack_Slice_Horizontal', 'Melee_1H_Attack_Stab', 'Melee_2H_Attack_Chop', 'Melee_2H_Attack_Slice', 'Melee_2H_Attack_Spin', 'Melee_2H_Attack_Stab', 'Melee_2H_Idle', 'Melee_Block', 'Melee_Block_Hit', 'Melee_Blocking', 'Melee_Unarmed_Attack_Kick', 'Melee_Unarmed_Attack_Punch_A', 'Melee_Unarmed_Idle'],
    'CombatRanged': ['Ranged_Bow_Aiming_Idle', 'Ranged_Bow_Draw', 'Ranged_Bow_Idle', 'Ranged_Bow_Release', 'Ranged_Magic_Raise', 'Ranged_Magic_Shoot', 'Ranged_Magic_Spellcasting', 'Ranged_Magic_Spellcasting_Long', 'Ranged_Magic_Summon', 'Ranged_1H_Shoot'],
    'Tools': ['Chop', 'Pickaxe', 'Dig', 'Hammer', 'Saw', 'Fishing_Cast', 'Fishing_Idle', 'Fishing_Catch', 'Work_A', 'Holding_A'],
    'Simulation': ['Waving', 'Cheering', 'Sit_Chair_Idle'],
    'Special': ['Skeletons_Idle', 'Skeletons_Walking', 'Skeletons_Death', 'Skeletons_Taunt', 'Skeletons_Awaken_Standing'],
}
KEEP_TRANSLATION = {'hips'}


def build_anim(adv, out):
    root = os.path.join(adv, 'KayKit_Character_Animations_1.1', 'Animations', 'gltf', 'Rig_Medium')
    p = Packer()
    base_js = None
    names0 = None
    p.js['animations'] = []
    for pack, clips in KEEP.items():
        js, buf = read_glb(os.path.join(root, f'Rig_Medium_{pack}.glb'))
        names = [n.get('name') for n in js['nodes']]
        if names0 is None:
            names0 = names
            base_js = js
            # the skeleton only: nodes, no meshes
            for n in js['nodes']:
                n.pop('mesh', None)
                n.pop('skin', None)
            p.js['nodes'] = js['nodes']
            p.js['scenes'] = [{'nodes': [i for i, n in enumerate(names) if n == 'root']}]
        assert set(names) == set(names0), pack
        idx0 = {n: i for i, n in enumerate(names0)}
        for a in js['animations']:
            if a['name'] not in clips:
                continue
            chans, samplers = [], []
            for c in a['channels']:
                bone = names[c['target']['node']]
                path = c['target']['path']
                if path == 'scale' or (path == 'translation' and bone not in KEEP_TRANSLATION):
                    continue
                s = a['samplers'][c['sampler']]
                acc = {}
                for key in ('input', 'output'):
                    ac = dict(js['accessors'][s[key]])
                    v = js['bufferViews'][ac['bufferView']]
                    raw = buf[v.get('byteOffset', 0) + ac.get('byteOffset', 0):][:ac['count'] * (16 if key == 'output' and path == 'rotation' else 12 if key == 'output' else 4)]
                    if key == 'output' and path == 'rotation':
                        # unit quaternions fit normalised int16 (half the size, error < 1e-4)
                        fl = struct.unpack('<%df' % (ac['count'] * 4), raw)
                        raw = struct.pack('<%dh' % len(fl), *[max(-32767, min(32767, round(x * 32767))) for x in fl])
                        ac['componentType'] = 5122
                        ac['normalized'] = True
                        ac.pop('min', None)
                        ac.pop('max', None)
                    ac['bufferView'] = p.view(raw)
                    ac.pop('byteOffset', None)
                    p.js['accessors'].append(ac)
                    acc[key] = len(p.js['accessors']) - 1
                samplers.append({'input': acc['input'], 'output': acc['output'], 'interpolation': s.get('interpolation', 'LINEAR')})
                chans.append({'sampler': len(samplers) - 1, 'target': {'node': idx0[bone], 'path': path}})
            p.js['animations'].append({'name': a['name'], 'channels': chans, 'samplers': samplers})
    got = {a['name'] for a in p.js['animations']}
    want = {c for v in KEEP.values() for c in v}
    assert got == want, want - got
    for k in ('textures', 'images', 'samplers', 'materials', 'meshes'):
        p.js.pop(k, None)
    write_glb(out, p.js, p.bin)


# ------------------------------------------------------------------------ props
WEAPONS = ['sword_1handed', 'sword_2handed', 'axe_1handed', 'axe_2handed', 'staff', 'wand', 'bow', 'dagger', 'shield_round_color', 'shield_badge_color', 'shield_square_color', 'shield_spikes_color', 'spellbook_closed', 'mug_full', 'quiver']
NATURE = ['Tree_1_A_Color1', 'Tree_1_B_Color1', 'Tree_2_A_Color1', 'Tree_2_B_Color1', 'Tree_2_C_Color1', 'Tree_3_A_Color1', 'Tree_3_B_Color1', 'Tree_4_A_Color1', 'Tree_4_B_Color1', 'Tree_Bare_1_A_Color1', 'Tree_Bare_2_A_Color1', 'Bush_1_A_Color1', 'Bush_2_A_Color1', 'Bush_3_A_Color1', 'Bush_4_A_Color1', 'Bush_4_C_Color1', 'Rock_1_A_Color1', 'Rock_1_D_Color1', 'Rock_1_G_Color1', 'Rock_2_A_Color1', 'Rock_2_D_Color1', 'Rock_3_A_Color1', 'Rock_3_D_Color1', 'Rock_3_J_Color1', 'Grass_1_A_Color1', 'Grass_2_A_Color1']
RESOURCES = ['Copper_Nuggets', 'Iron_Nuggets', 'Silver_Nuggets', 'Gold_Nuggets', 'Stone_Chunks_Large', 'Wood_Log_Stack', 'Wood_Planks_Stack_Medium', 'Wood_Planks_Stack_Small', 'Fuel_A_Barrel', 'Textiles_Stack_Small', 'Iron_Bars_Stack_Small', 'Copper_Bars_Stack_Small', 'Stone_Bricks_Stack_Small']


HALLOWEEN = ['tree_dead_large', 'tree_dead_medium', 'tree_dead_small', 'gravestone', 'grave_A', 'gravemarker_A', 'pumpkin_orange', 'pumpkin_orange_jackolantern', 'lantern_standing', 'skull', 'bone_A', 'ribcage', 'fence_broken', 'coffin']


# (colour folder, model) pairs from the Platformer pack: banners and signposts for the village
PLATFORMER = [('red', 'flag_A_red'), ('blue', 'flag_C_red'.replace('red', 'blue')), ('green', 'flag_B_green'), ('yellow', 'signage_arrow_stand_yellow'), ('yellow', 'signage_arrows_right_yellow'), ('neutral', 'sign')]


DUNGEON = ['chest', 'chest_gold', 'coin_stack_medium', 'coin_stack_small', 'barrel_large', 'barrel_small_stack', 'box_large', 'crates_stacked', 'keg_decorated', 'torch_lit', 'banner_red', 'banner_blue', 'sword_shield', 'table_medium_tablecloth_decorated_B', 'stool', 'chair', 'bottle_A_green', 'shelf_small_candles', 'candle_lit', 'key']


def pack_models(folder, names, out):
    p = Packer()
    for n in names:
        js, buf = read_gltf(os.path.join(folder, n + '.gltf'))
        p.add_model(n, js, buf, folder)
    p.save(out)


def main():
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)

    def pk(pack):
        d = os.path.join(src, pack, pack)
        return d if os.path.isdir(d) else os.path.join(src, pack)

    adv = pk('KayKit_Adventurers_2.0_FREE')
    for c in ('Knight', 'Mage', 'Barbarian', 'Rogue', 'Rogue_Hooded', 'Ranger'):
        open(os.path.join(out, c + '.glb'), 'wb').write(open(os.path.join(adv, 'Characters', 'gltf', c + '.glb'), 'rb').read())
    sk = pk('KayKit_Skeletons_1.1_FREE')
    for c in ('Skeleton_Minion', 'Skeleton_Mage', 'Skeleton_Rogue', 'Skeleton_Warrior'):
        open(os.path.join(out, c + '.glb'), 'wb').write(open(os.path.join(sk, 'characters', 'gltf', c + '.glb'), 'rb').read())
    build_anim(os.path.join(src, 'KayKit_Character_Animations_1.1'), os.path.join(out, 'anim.glb'))
    pack_models(os.path.join(adv, 'Assets', 'gltf'), WEAPONS, os.path.join(out, 'weapons.glb'))
    pack_models(os.path.join(pk('KayKit_Forest_Nature_Pack_1.0_FREE'), 'Assets', 'gltf'), NATURE, os.path.join(out, 'nature.glb'))
    pack_models(os.path.join(pk('KayKit_ResourceBits_1.0_FREE'), 'Assets', 'gltf'), RESOURCES, os.path.join(out, 'resources.glb'))
    pack_models(os.path.join(pk('KayKit_HalloweenBits_1.0_FREE'), 'Assets', 'gltf'), HALLOWEEN, os.path.join(out, 'halloween.glb'))
    pack_models(os.path.join(pk('KayKit_Dungeon_Pack_1.1_FREE'), 'Assets', 'gltf'), DUNGEON, os.path.join(out, 'dungeon.glb'))
    pf = os.path.join(pk('KayKit_Platformer_Pack_1.0_FREE'), 'Assets', 'gltf')
    p = Packer()
    for col, n in PLATFORMER:
        js, buf = read_gltf(os.path.join(pf, col, n + '.gltf'))
        p.add_model(n, js, buf, os.path.join(pf, col))
    p.save(os.path.join(out, 'platformer.glb'))
    for f in sorted(os.listdir(out)):
        print(f, os.path.getsize(os.path.join(out, f)))


main()
