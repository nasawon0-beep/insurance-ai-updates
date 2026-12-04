from __future__ import annotations

import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "index.html"
ANDROID = ROOT / "api" / "android.json"
WINDOWS = ROOT / "api" / "windows.json"
WINDOWS_LATEST = ROOT / "api" / "windows-latest.json"
WINDOWS_TEST = ROOT / "api" / "windows-brand-test.json"
LOGO = ROOT / "assets" / "brand" / "moadoom-icon-b.svg"
RELEASE_TAG = "v2.5.35-windows"
ANDROID_RELEASE_TAG = "android-phase20-profile"
WINDOWS_ASSET = "Insurance_AI_2.5.35_x64-setup.exe"
ANDROID_ASSET = "Moadoom_Android_1.0.0-phase20_debug.apk"
WINDOWS_URL = 'https://github.com/nasawon0-beep/insurance-ai/releases/download/v2.5.35-windows/Insurance_AI_2.5.35_x64-setup.exe'
ANDROID_URL = f"https://github.com/nasawon0-beep/insurance-ai/releases/download/{ANDROID_RELEASE_TAG}/{ANDROID_ASSET}"
WINDOWS_SIGNATURE = "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVUa2tvZmJNSGFpbExZTUxoMUJCbVhnYUtxTEI4Z01ObmdTWFRnU1FDVVh5STZodGw5dFJMbzBsMFR2K1N3cTU4a1JpV1RIQ1RtUzRtdVhmaThTOWdTOWtEZWpzMENpRGdnPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk2Mzc2NDU5CWZpbGU6SW5zdXJhbmNlIEFJXzIuNS4zNV94NjQtc2V0dXAuZXhlCnlUbGRIYWFNbGNvdEVDZE5pVjRXMUwyeEdqV1JDbVZCR3k3S0E5VnVvYVlyWGsveUxOMVZZU2ZzbkFJNk02MWhHbHpaVU9uWkRyMjIxU0Z1UXNrN0FBPT0K"
WINDOWS_TEST_TAG = "v2.5.5-brand-b-test.2"
WINDOWS_TEST_ASSET = "Moadoom_2.5.5_brand-b-test.2_x64-setup.exe"


def test_original_b_logo_is_preserved_and_selected_m_logo_is_referenced() -> None:
    assert hashlib.sha256(LOGO.read_bytes().replace(b"\r\n", b"\n")).hexdigest() == "f0b103e3d9a2a9000db1a5ff3f6e2f00f43d2b3967507307e80ec1010fdec893"
    html = INDEX.read_text(encoding="utf-8")
    assert "assets/brand/moadoom-mark-m.svg" in html
    mark = (ROOT / "assets" / "brand" / "moadoom-mark-m.svg").read_text(encoding="utf-8")
    assert 'viewBox="0 0 28 28"' in mark
    assert 'fill="#1761ff"' in mark
    assert ">모<" not in html


def test_windows_stable_and_updater_metadata_match_verified_setup() -> None:
    stable = json.loads(WINDOWS.read_text(encoding="utf-8"))
    latest = json.loads(WINDOWS_LATEST.read_text(encoding="utf-8"))
    assert stable["version"] == "2.5.35"
    assert stable["url"] == WINDOWS_URL
    assert stable["fileName"] == WINDOWS_ASSET
    assert stable["fileSize"] == "204,108,363 bytes"
    assert stable["checksum"]["sha256"] == "315d501587085ce3aa73d64c27546eed3e78ab868b2addc48eed9c16a959d6ee"
    assert stable["signature"] == WINDOWS_SIGNATURE
    assert latest["version"] == "v2.5.35"
    assert set(latest["platforms"]) == {"windows-x86_64"}
    updater = latest["platforms"]["windows-x86_64"]
    assert updater["url"] == WINDOWS_URL
    assert updater["signature"] == WINDOWS_SIGNATURE
    assert latest["notes"] == stable["notes"]
    assert latest["pub_date"] == stable["pub_date"]
    if stable["pub_date"] is None:
        assert stable["release_status"] == "blocked-pending-public-readback-and-final-acceptance"
        assert latest["release_status"] == stable["release_status"]
    else:
        from datetime import datetime
        assert datetime.fromisoformat(stable["pub_date"].replace("Z", "+00:00")).tzinfo is not None
        assert "release_status" not in stable and "release_status" not in latest


def test_android_metadata_is_explicitly_phase20_debug_beta() -> None:
    data = json.loads(ANDROID.read_text(encoding="utf-8"))
    assert data["status"] == "test"
    assert data["versionCode"] == 20
    assert data["versionName"] == "1.0.0-phase20"
    assert data["releaseType"] == "debug"
    assert data["minimumAndroid"] == "8.0"
    assert data["downloadUrl"] == ANDROID_URL
    assert data["fileName"] == ANDROID_ASSET
    assert data["fileSize"] == "32,769,886 bytes"
    assert data["checksum"]["sha256"] == "26b4cc1536995f26fa6e0d393bdd7f4f1c2bcee61e246f2346f386e4c1169dda"
    assert any("기존 주소로 한 번 정상 연결" in item for item in data["requirements"])
    warning_text = " ".join(data["warnings"])
    assert "debug APK" in warning_text
    assert "실제 기기" in warning_text
    assert "완료되지 않았습니다" in warning_text


def test_windows_stable_is_separate_from_old_brand_test_candidate() -> None:
    stable = json.loads(WINDOWS.read_text(encoding="utf-8"))
    candidate = json.loads(WINDOWS_TEST.read_text(encoding="utf-8"))
    assert stable["version"] == "2.5.35"
    assert stable["url"] == WINDOWS_URL
    assert candidate["channel"] == "brand-test"
    assert candidate["internalVersion"] == "2.5.5"
    assert candidate["updaterArtifact"] is False
    assert candidate["fileSize"] == "195,045,033 bytes"
    assert candidate["checksum"]["sha256"] == "dfd688fdf559129b54966e9e948eb49f4481f343dc3b543dcb79773920233cc4"
    assert WINDOWS_TEST_TAG in candidate["downloadUrl"]
    assert candidate["downloadUrl"].endswith("/" + WINDOWS_TEST_ASSET)


def test_android_direct_release_uses_stable_pc_without_replacing_trial_feed() -> None:
    html = INDEX.read_text(encoding="utf-8")
    direct = json.loads((ROOT / "api/android-onestore-preview.json").read_text(encoding="utf-8"))
    assert direct["versionName"] == "1.0.5" and direct["versionCode"] == 7
    assert direct["packageName"] == "com.flowon.moadoom"
    assert direct["releaseType"] == "release"
    assert direct["channel"] == "direct-stable"
    assert direct["storeApprovalVerified"] is True
    assert direct["storePublished"] is True
    assert direct["storeUrl"] == "https://m.onestore.co.kr/v2/ko-kr/app/0001013779"
    assert f'href="{direct["storeUrl"]}" id="android-store-download"' in html
    assert direct["automaticTrialReplacement"] is False
    assert direct["checksum"]["sha256"] == "6f607b1b361d9c3c3a538e168e99c870387cc1befbfa0426db534327197dfdf4"
    assert f'href="{direct["downloadUrl"]}"' in html
    assert f'href="{direct["compatiblePc"]["downloadUrl"]}"' in html
    assert direct["compatiblePc"]["version"] == "2.5.35"
    assert direct["compatiblePc"]["channel"] == "stable"
    assert direct["compatiblePc"]["downloadUrl"] == WINDOWS_URL
    assert "‘지금 업데이트’ 또는 ‘나중에’" in html
    assert f'href="{WINDOWS_URL}"' in html
    assert html.count('<article class="download-card">') == 2
    assert "api/android-onestore-preview.json" in html
    assert "url:'api/android.json'" not in html
    for notice in ("Android 1.0.5가 원스토어에 정식 출시", "1.0.5 · 빌드 7", "자동 교체되지 않습니다", "시험 앱을 삭제하지 말고", "휴대폰 잠금 설정하고 계속", "같은 계정", "알 수 없는 앱 설치"):
        assert notice in html
    assert "Android 베타" not in html and "사전 설치판" not in html
    assert "untagged-" not in html
    assert json.loads(ANDROID.read_text(encoding="utf-8"))["versionCode"] == 20
    assert json.loads(WINDOWS.read_text(encoding="utf-8"))["version"] == "2.5.35"


def test_smooth_scroll_does_not_intercept_download_buttons() -> None:
    html = INDEX.read_text(encoding="utf-8")
    assert "a[href^=\"#\"]:not(.download-button)" in html or "a[href^='#']:not(.download-button)" in html
    assert "const androidConfig=" in html
    assert "loadPlatformInfo(windowsConfig)" in html
    assert "loadPlatformInfo(androidConfig)" in html


def test_windows_deferred_preservation_notice_is_explicit() -> None:
    notice = '기존 자료 전환 시 소유권 확인이 필요할 수 있습니다. 실기기 업데이트 자료보존 최종 확인 중입니다. 자료가 안 보이면 초기화·재등록하지 말고 문의해 주세요.'
    assert notice in INDEX.read_text(encoding="utf-8")
    for path in (WINDOWS, WINDOWS_LATEST):
        assert notice in json.loads(path.read_text(encoding="utf-8"))["notes"]
