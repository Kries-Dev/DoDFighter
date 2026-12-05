"""Extract files from the LF2 v2.0a installer (port of OpenLF2's InstallerArchive::index)."""
import struct, sys, zlib, bz2, os
def u16(b,o): return struct.unpack_from('<H',b,o)[0]
def u32(b,o): return struct.unpack_from('<I',b,o)[0]
def decode(method, data, size):
    if method == 0: return data
    if method == 1: return zlib.decompress(data)
    if method == 2: return bz2.decompress(data)
    raise ValueError(method)
def entries(b):
    pe = u32(b,0x3c); count = u16(b,pe+6); sections = pe+24+u16(b,pe+20)
    overlay = max(u32(b,sections+i*40+20)+u32(b,sections+i*40+16) for i in range(count))
    assert b[overlay:overlay+6] == b'wwgT)H'
    cur = overlay+6; table=None; payload=None
    while cur < len(b):
        id_, flags, size = u16(b,cur), u16(b,cur+2), u32(b,cur+4); body=cur+8
        if id_ == 0x7f7f: payload = body+4; break
        if id_ == 0x143a: table = decode(b[body+4], b[body+5:body+size], u32(b,body))
        cur = body+size
    n = u32(table,0); cur=4; out={}
    for i in range(n):
        size = u16(table,cur); rec = table[cur:cur+size]
        if u16(rec,2) == 0:
            name = rec[62:].split(b'\0')[0].decode('latin-1').replace('\\','/').lower()
            off, comp, dec = u32(rec,6), u32(rec,10), u32(rec,18)
            out[name] = (b[payload+off], payload+off+1, comp-1, dec)
        cur += size
    return out
if __name__ == '__main__':
    b = open(sys.argv[1],'rb').read(); dest = sys.argv[2]
    es = entries(b)
    for name,(m,o,c,d) in es.items():
        p = os.path.join(dest, name); os.makedirs(os.path.dirname(p) or dest, exist_ok=True)
        open(p,'wb').write(decode(m, b[o:o+c], d))
    print(len(es), 'files')
