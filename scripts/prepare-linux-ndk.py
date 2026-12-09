"""Install pinned Linux NDK into a user cache, verifying Google's archive checksum."""
from pathlib import Path
import hashlib, os, stat, sys, urllib.request, xml.etree.ElementTree as ET, zipfile

root=Path.home()/'.cache'/'nightport-android'
target=root/'android-ndk-r27d'
clang=target/'toolchains/llvm/prebuilt/linux-x86_64/bin/aarch64-linux-android30-clang'
marker=target/'.nightport-complete'
if clang.exists() and marker.exists():
    print(target)
    sys.exit(0)
root.mkdir(parents=True,exist_ok=True)
url='https://dl.google.com/android/repository/'
archive='android-ndk-r27d-linux.zip'
print('Downloading Linux Android NDK r27d (first build only).',file=sys.stderr)
xml=ET.fromstring(urllib.request.urlopen(url+'repository2-1.xml',timeout=60).read())
found=None
for complete in xml.iter('complete'):
    if complete.findtext('url')==archive:
        found=complete;break
if found is None:raise SystemExit('Pinned NDK archive missing from Google repository metadata')
checksum=found.find('checksum')
algorithm=checksum.get('type','sha1').replace('-','').lower()
if algorithm not in ('sha1','sha256'):raise SystemExit('Unknown checksum algorithm')
dest=root/(archive+'.download')
with urllib.request.urlopen(url+archive,timeout=120) as response, dest.open('wb') as output:
    while True:
        block=response.read(1024*1024)
        if not block:break
        output.write(block)
hasher=hashlib.new(algorithm)
with dest.open('rb') as f:
    for block in iter(lambda:f.read(1024*1024),b''):hasher.update(block)
if hasher.hexdigest()!=checksum.text.strip().lower():raise SystemExit('NDK checksum mismatch; archive not extracted')
with zipfile.ZipFile(dest) as z:
    for member in z.infolist():
        p=(root/member.filename).resolve()
        if target.resolve() not in (p,*p.parents):raise SystemExit('Unexpected archive path')
    for member in z.infolist():
        p=root/member.filename
        if stat.S_ISLNK(member.external_attr>>16):
            link=z.read(member).decode('utf-8')
            resolved=(p.parent/link).resolve()
            if target.resolve() not in (resolved,*resolved.parents):raise SystemExit('Unexpected NDK symlink')
            p.parent.mkdir(parents=True,exist_ok=True)
            if p.is_symlink():p.unlink()
            os.symlink(link,p)
            continue
        p=Path(z.extract(member,root))
        mode=(member.external_attr>>16)&0o777
        if mode:os.chmod(p,mode)
if not clang.exists():raise SystemExit('Linux NDK compiler missing after extraction')
marker.write_text(archive+'\n',encoding='utf-8')
print(target)
