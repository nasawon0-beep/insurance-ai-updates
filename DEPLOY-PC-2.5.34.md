# Pending coordinated publication

This local preparation is not ready to deploy. PC metadata is cryptographically verified, but its publication timestamp is deliberately null and release_status remains blocked.

Before publishing this branch:

1. Confirm approval of ONEstore 1.0.2, versionCode 3, product 0001013779, requested 2026-12-03 12:49:08 KST.
2. Complete the PC 2.5.34 isolated desktop acceptance check and retain the signed files from release ID 467887698, commit c587d2db3b413e7d2a5c0e6b2effb411efa52afe.
3. Publish the approved formal Android app, obtain its real store product link, and replace the primary Android download card/loader with that formal link. Preserve the phase20 trial update feed as a separate channel. Current Android card is still the previous trial card and must not be published together with this new PC version as-is.
4. Publish the exact PC draft, then read back both public installer URLs, version/tag, SHA-256 and updater signature. Draft asset URLs may contain an internal untagged path; never use that path as the public feed URL.
5. Set pub_date in both PC feeds to the verified publication time and remove release_status. Update the download tests and run all site checks.
6. Rebase onto the latest site main, preserving concurrent changes, then deploy and verify public feeds and links.

Operating customer data and the currently working trial phone have not been updated by this preparation.
