"""Rebuild the checked-in Finder template only when changing the design.
Run with ds_store 1.3.1 and mac_alias 2.2.2. Packaging itself is offline.
"""
from datetime import datetime, timezone
from pathlib import Path

from ds_store import DSStore
import mac_alias as mac

# Resolve by name on the mounted volume, never by paths or file IDs from the build Mac.
name = "Yorushika Player"
date = datetime(2026, 1, 1, tzinfo=timezone.utc)
volume = mac.VolumeInfo(name, date, mac.ALIAS_HFS_VOLUME_SIGNATURE,
                        mac.ALIAS_EJECTABLE_DISK, 0, bytes(2), posix_path="/Volumes/" + name)
picture = mac.TargetInfo(mac.ALIAS_KIND_FILE, "summer.jpg", mac.ALIAS_NO_CNID,
                         mac.ALIAS_NO_CNID, date, bytes(4), bytes(4),
                         posix_path="/.background/summer.jpg", carbon_path=name + ":.background:summer.jpg")

with DSStore.open(str(Path(__file__).with_name("layout.dsstore")), "w+") as layout:
    root = layout["."]
    root["icvl"] = ("type", b"icnv")
    root["vSrn"] = ("long", 1)
    root["bwsp"] = {
        "WindowBounds": "{{200, 135}, {736, 492}}",
        "ContainerShowSidebar": False, "ShowToolbar": False, "ShowSidebar": False,
        "ShowPathbar": False, "ShowStatusBar": False, "ShowTabView": False,
        "PreviewPaneVisibility": False,
    }
    root["icvp"] = {
        "viewOptionsVersion": 1, "arrangeBy": "none", "showIconPreview": True,
        "iconSize": 104.0, "textSize": 13.0, "labelOnBottom": True, "showItemInfo": False,
        "gridOffsetX": 0.0, "gridOffsetY": 0.0, "gridSpacing": 100.0,
        "backgroundColorRed": 1.0, "backgroundColorGreen": 1.0, "backgroundColorBlue": 1.0,
        "backgroundType": 2, "backgroundImageAlias": mac.Alias(volume=volume, target=picture).to_bytes(),
    }
    layout["Yorushika.app"]["Iloc"] = (184, 203)
    layout["Applications"]["Iloc"] = (552, 203)
