"""Prepare exact, previously approved desktop fonts for clean CI checkouts."""
from pathlib import Path
from hashlib import sha256
from io import BytesIO
from time import sleep
from urllib.request import urlopen, Request
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "font-candidates"
VENDOR = ROOT / "vendor/desktop-fonts"
RAW = "https://raw.githubusercontent.com/"
SOURCE_HAN = RAW + "adobe-fonts/source-han-sans/a4f7cf94edfb9d7ffbdfc4841de276358bd7e0f2/"
PEARL = RAW + "max32002/TaiwanPearl/9ecf6a9bf836405636c7e9dda8f5553c652f4993/"
ZHUQUE_ZIP = "https://github.com/TrionesType/zhuque/releases/download/v0.212/ZhuqueFangsong-v0.212.zip"
ZHUQUE_ZIP_HASH = "bb8b661a7643d2296a72d9d10530a00949419c4e527fb61783f73c2ba1a8c062"
LIMIT = 70 * 1024 * 1024

def verified(data, digest, name):
    if sha256(data).hexdigest() != digest:
        raise ValueError("SHA-256 mismatch: " + name)
    return data

def download(url, digest):
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={"User-Agent": "Yorushika-Player-build"}), timeout=90) as r:
                data = r.read(LIMIT + 1)
            if len(data) > LIMIT:
                raise ValueError("Download too large")
            return verified(data, digest, url)
        except Exception:
            if attempt == 2:
                raise
            sleep(2 ** attempt)

def install(name, digest, load):
    dest = DEST / name
    if dest.is_file():
        verified(dest.read_bytes(), digest, name)
        return
    data = verified(load(), digest, name)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)

def from_zip():
    archive = download(ZHUQUE_ZIP, ZHUQUE_ZIP_HASH)
    with ZipFile(BytesIO(archive)) as z:
        matches = [p for p in z.infolist()
                   if not p.is_dir() and Path(p.filename).name == "ZhuqueFangsong-Regular.ttf"]
        if len(matches) != 1 or matches[0].file_size > LIMIT:
            raise ValueError("Unexpected Zhuque archive contents")
        return z.read(matches[0])

def main():
    for name, digest in [
        ("SourceHanSans/LICENSE.txt", "fcac737e761ec63dbfbdce11030a1780161920d80315edba9c8beff1c2bac5a2"),
        ("SoukouMincho/OFL-1.1.txt", "cfd30289ff074c22b04ab24e584c7bb38a478e598ea1814c84138d091605e0e2"),
        ("TaiwanPearl/LICENSE.txt", "e564f06d018e7b95bc3594c96a17f1d41865af4038c375e7aa974dd69df38602"),
        ("GenRyu/LICENSE.txt", "d84b652ca46586043946969a33c1dbf5a43028440825ae744a325965bec4c8fb"),
        ("GenWan/LICENSE.txt", "d84b652ca46586043946969a33c1dbf5a43028440825ae744a325965bec4c8fb"),
        ("Zhuque/LICENSE.txt", "66cc01ad4df62fca6936431a426104cb32a52ce8da49de9a7d643e02d7659043"),
        ("SoukouMincho/SoukouMincho.ttf", "82c7d5fe924966c231adb4275d86ef0176390e755ccaaca9b3f3407516229657"),
    ]:
        install(name, digest, lambda: (VENDOR / name).read_bytes())
    for name, source, digest in [
        ("GenRyu/GenRyuMin2TW-B.otf", "android/app/src/main/res/font/gen_ryu_min_bold.otf",
         "5e7d2c11cf9860c94ac7d1fba742329f6015f7042c736232e1e69eb8ab12d5da"),
        ("GenWan/GenWanMin2TW-R.otf", "android/app/src/main/res/font/gen_wan_min_regular.otf",
         "4c1cea221f35ccfd7c27e295238012d3b48e57d149b92b4eb7d71aeb25d798cf"),
    ]:
        install(name, digest, lambda: (ROOT / source).read_bytes())
    for name, url, digest in [
        ("SourceHanSans/SourceHanSansCN-Regular.otf", SOURCE_HAN + "SubsetOTF/CN/SourceHanSansCN-Regular.otf",
         "e2bc8a2e7f37474b774fff8db758681ece40bb6947a90d571bce9dd60671a8e4"),
        ("SourceHanSans/SourceHanSansJP-Regular.otf", SOURCE_HAN + "SubsetOTF/JP/SourceHanSansJP-Regular.otf",
         "40d1b760d1135539f6b6e0ee2b9f415de6d97576f7676840b06306c7c190c074"),
        ("TaiwanPearl/TaiwanPearl-Regular.ttf", PEARL + "ttf/TaiwanPearl-Regular.ttf",
         "bf021e90511fe157c2ecb1472fa3f8ed22f356e2823bcbd413117209cd99b786"),
    ]:
        install(name, digest, lambda: download(url, digest))
    install("Zhuque/ZhuqueFangsong-Regular.ttf",
            "558c62730844fe54ba220146ed62f859d4e2880188d92d985f8921c6e3743bc4", from_zip)
    print("All seven approved desktop fonts and six license files verified.")

if __name__ == "__main__":
    main()
