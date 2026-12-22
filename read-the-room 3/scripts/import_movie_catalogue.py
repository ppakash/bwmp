#!/usr/bin/env python3
"""Import a reviewed canonical movie CSV into Supabase (stdlib only).

Required CSV columns:
source,source_id,canonical_title,release_year,original_language,industry,verification_status

Only rows explicitly marked `verified` are imported. This script does not
scrape or decide canonical titles; the source CSV must be reviewed first.
"""
import csv
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

REQUIRED = {
    "source", "source_id", "canonical_title", "release_year",
    "original_language", "industry", "verification_status",
}
ALLOWED_INDUSTRIES = {"Bollywood", "Hollywood"}
CONFLICT = "canonical_title,release_year,original_language,industry"
BATCH_SIZE = 250


def fail(message: str) -> None:
    print(f"ERROR: {message}", file=sys.stderr)
    raise SystemExit(1)


def main() -> None:
    if len(sys.argv) != 2:
        fail("Usage: python scripts/import_movie_catalogue.py path/to/reviewed_movies.csv")

    url = os.environ.get("NEXT_PUBLIC_SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url or not key:
        fail("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your shell environment.")

    rows = []
    seen = set()
    with open(sys.argv[1], newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        missing = REQUIRED - set(reader.fieldnames or [])
        if missing:
            fail("CSV is missing columns: " + ", ".join(sorted(missing)))
        for line_number, row in enumerate(reader, start=2):
            title = (row.get("canonical_title") or "").strip()
            language = (row.get("original_language") or "").strip()
            industry = (row.get("industry") or "").strip()
            status = (row.get("verification_status") or "").strip().lower()
            year_raw = (row.get("release_year") or "").strip()
            if not title or not language or not year_raw:
                fail(f"Line {line_number}: title, original_language and release_year are required.")
            if status != "verified":
                fail(f"Line {line_number}: only editorially verified rows can be imported (got {status!r}).")
            if industry not in ALLOWED_INDUSTRIES:
                fail(f"Line {line_number}: industry must be Bollywood or Hollywood.")
            try:
                year = int(year_raw)
            except ValueError:
                fail(f"Line {line_number}: invalid release_year {year_raw!r}.")
            if year < 1888 or year > 2100:
                fail(f"Line {line_number}: release_year is outside the accepted range.")
            natural_key = (title.casefold(), year, language.casefold(), industry)
            if natural_key in seen:
                fail(f"Line {line_number}: duplicate canonical movie record {title!r} ({year}, {language}).")
            seen.add(natural_key)
            rows.append({
                "source": (row.get("source") or "manual").strip() or "manual",
                "source_id": (row.get("source_id") or "").strip() or None,
                "canonical_title": title,
                "release_year": year,
                "original_language": language,
                "industry": industry,
                "verification_status": "verified",
            })

    if not rows:
        fail("CSV contains no movie rows.")

    endpoint = f"{url}/rest/v1/movies?on_conflict={urllib.parse.quote(CONFLICT, safe=',')}"
    total = len(rows)
    for start in range(0, total, BATCH_SIZE):
        batch = rows[start:start + BATCH_SIZE]
        request = urllib.request.Request(
            endpoint,
            data=json.dumps(batch).encode("utf-8"),
            method="POST",
            headers={
                "apikey": key,
                "Authorization": f"Bearer {key}",
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates,return=minimal",
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                if response.status not in (200, 201, 204):
                    fail(f"Supabase returned HTTP {response.status}.")
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", errors="replace")
            fail(f"Supabase import failed (HTTP {error.code}): {detail}")
        except urllib.error.URLError as error:
            fail(f"Could not reach Supabase: {error}")
        print(f"Imported/updated {min(start + len(batch), total)} of {total} verified movies")
        time.sleep(0.15)

    print(f"Done. Imported/updated {total} canonical movie records.")


if __name__ == "__main__":
    main()
