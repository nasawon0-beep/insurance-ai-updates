# Pending coordinated publication

This local preparation is not ready to deploy. PC metadata is cryptographically verified, but its publication timestamp is deliberately null and release_status remains blocked.

Before publishing this branch:

1. Confirm upload, review request, and approval of the new ONEstore 1.0.3, versionCode 4, product 0001013779, matching outputs/onestore-103-verification.json. The previous 1.0.2 approval is insufficient; 1.0.3 submission is still pending.
2. Complete the PC 2.5.34 isolated desktop acceptance check and retain the signed files from release ID 467887698, commit c587d2db3b413e7d2a5c0e6b2effb411efa52afe.
3. Publish the approved formal Android app and verify its actual product page. The primary Android card is now staged for ONEstore 1.0.3 and no longer loads trial metadata. Validate the staged store URL before publication. Preserve api/android.json (phase20) unchanged; package/signature channels cannot be silently merged.
4. Publish the exact PC draft, then read back both public installer URLs, version/tag, SHA-256 and updater signature. Draft asset URLs may contain an internal untagged path; never use that path as the public feed URL.
5. Set pub_date in both PC feeds to the verified publication time and remove release_status. Update the download tests and run all site checks.
6. Rebase onto the latest site main, preserving concurrent changes, then deploy and verify public feeds and links.

Operating customer data and the currently working trial phone have not been updated by this preparation.
