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
RELEASE_TAG = "v2.5.30-windows"
ANDROID_RELEASE_TAG = "android-phase20-profile"
WINDOWS_ASSET = "Insurance_AI_2.5.30_x64-setup.exe"
ANDROID_ASSET = "Moadoom_Android_1.0.0-phase20_debug.apk"
WINDOWS_URL = 'https://github.com/nasawon0-beep/insurance-ai/releases/download/v2.5.30-windows/Insurance_AI_2.5.30_x64-setup.exe'
ANDROID_URL = f"https://github.com/nasawon0-beep/insurance-ai/releases/download/{ANDROID_RELEASE_TAG}/{ANDROID_ASSET}"
WINDOWS_SIGNATURE = "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVUa2tvZmJNSGFpbEZpaWdkUUVNMUowM2M1U043RnFXVXByMTVnSEVsNlE0WmhEVy9QZ2NWUkFFbTBCNTZHTk1LaFdVTGtnYTBQQXA4d2xxSGJHREgvcnlDYjFiVGlXT2dFPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk2MjY5NjI4CWZpbGU6SW5zdXJhbmNlIEFJXzIuNS4zMF94NjQtc2V0dXAuZXhlCmdTY3ViR1E3MUdNa2hSQ3BVMWNGbWFnRzRSZUN6TlpoRExTa1UvRHRLa0J4RmU3ZzdRYXMzTjJGR3FvU2pWRThPTkx3OGx3OGU0ejkzbDhobEZBTkRnPT0K"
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
    assert stable["version"] == "2.5.30"
    assert stable["url"] == WINDOWS_URL
    assert stable["fileName"] == WINDOWS_ASSET
    assert stable["fileSize"] == "204,135,610 bytes"
    assert stable["checksum"]["sha256"] == "673c1d1233ac1920ef7069b2ec4f5266e6474769d867fca38a2f2293221b9219"
    assert stable["signature"] == WINDOWS_SIGNATURE
    assert latest["version"] == "v2.5.30"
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
    assert stable["version"] == "2.5.30"
    assert stable["url"] == WINDOWS_URL
    assert candidate["channel"] == "brand-test"
    assert candidate["internalVersion"] == "2.5.5"
    assert candidate["updaterArtifact"] is False
    assert candidate["fileSize"] == "195,045,033 bytes"
    assert candidate["checksum"]["sha256"] == "dfd688fdf559129b54966e9e948eb49f4481f343dc3b543dcb79773920233cc4"
    assert WINDOWS_TEST_TAG in candidate["downloadUrl"]
    assert candidate["downloadUrl"].endswith("/" + WINDOWS_TEST_ASSET)


def test_download_ui_links_stable_windows_and_phase20_android() -> None:
    html = INDEX.read_text(encoding="utf-8")
    assert f'href="{WINDOWS_URL}"' in html
    assert f'href="{ANDROID_URL}"' in html
    assert html.count('<article class="download-card">') == 2
    assert "<h3>Windows</h3>" in html
    assert "안정 버전 2.5.30" in html
    assert "Windows 10 이상 · 64비트" in html
    assert ">Windows용 다운로드<" in html
    assert "<h3>Android</h3>" in html
    assert ">APK 다운로드<" in html
    assert "Android 8.0 이상 · PC와 같은 Wi-Fi에서 연결" in html
    assert ">베타<" in html
    assert "베타 · 1.0.0-phase20 · 빌드 20" in html
    assert "가족 연결" in html
    assert "모아둠 계정 가입·로그인과 7일 무료체험을 반영한 최신 검수 버전입니다." in html
    assert "개발용 서명 APK" in html
    assert 'id="android-download"' in html
    assert 'id="windows-download"' in html
    assert 'id="android-version"' in html
    assert "알 수 없는 앱 설치" in html
    assert "기존 주소로 한 번 정상 연결" in html
    assert "실폰 QR·동기화 및 업데이트 설치 흐름의 전체 검증은 완료되지 않았습니다" in html
    for notice in ("phase11·12", "최초 한 번", "삭제하지 마세요", "브라우저 다운로드", "Android 설치 승인", "무인 업데이트가 아닙니다"):
        assert notice in html
        assert notice in " ".join(json.loads(ANDROID.read_text(encoding="utf-8"))["warnings"])
    assert 'id="windows-test-download"' not in html
    assert "v2.5.5-brand-b-test" not in html
    assert "v2.5.9-windows" not in html
    assert "untagged-" not in html  # Draft 임시 주소 금지
    assert f"releases/download/v2.5.10-windows/Insurance.AI_2.5.10" not in html
    for unsupported_claim in (
        "IP 변경 자동 연결 완료",
        "실폰 검증 완료",
        "Android 무인 자동 설치",
        "자동 결제",
        "만료 시 사용 차단",
        "안내 메일 자동 발송",
    ):
        assert unsupported_claim not in html
    assert "iOS" not in html
    assert "macOS" not in html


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
