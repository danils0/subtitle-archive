#!/usr/bin/env python3
"""Validate production and QA subtitle catalogues without modifying repository data."""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import date
from pathlib import Path
from typing import Any

SUPPORTED_FORMATS = {"srt", "ass", "vtt"}
SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
FILENAME_PATTERN = re.compile(r"^[a-z0-9][a-z0-9.-]*\.[a-z0-9]+$")
LANGUAGE_TOKEN_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
REQUIRED_STRING_FIELDS = (
    "id",
    "type",
    "title",
    "language",
    "format",
    "file",
    "addedAt",
)
OPTIONAL_STRING_FIELDS = ("languageName", "release", "source", "encoding")


def is_plain_object(value: Any) -> bool:
    return isinstance(value, dict)


def is_non_empty_string(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def is_valid_date(value: Any) -> bool:
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return False
    try:
        return date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False


def is_positive_integer(value: Any) -> bool:
    return type(value) is int and value > 0


def is_non_negative_integer(value: Any) -> bool:
    return type(value) is int and value >= 0


def path_error(file_value: Any) -> str | None:
    if not isinstance(file_value, str) or not file_value:
        return "file must be a normalized repository-relative path"
    if (
        file_value.startswith("/")
        or "\\" in file_value
        or any(character in file_value for character in ("%", "?", "#", ":"))
        or any(ord(character) < 32 or ord(character) == 127 or character.isspace()
               for character in file_value)
    ):
        return "file must be a normalized repository-relative path"
    parts = file_value.split("/")
    if len(parts) < 4 or any(part in ("", ".", "..") for part in parts):
        return "file path contains an invalid or traversal segment"
    filename = parts[-1]
    if not FILENAME_PATTERN.fullmatch(filename) or ".." in filename:
        return "file must have a safe lowercase filename and extension"
    extension = filename.rsplit(".", 1)[-1]
    if extension not in SUPPORTED_FORMATS:
        return f"unsupported subtitle extension: {extension}"
    return None


def validate_record(
    record: Any,
    index: int,
    root: Path,
    catalogue_kind: str,
    seen_ids: set[str],
    seen_files: set[str],
) -> list[str]:
    errors: list[str] = []
    prefix = f"record[{index}]"

    if not is_plain_object(record):
        return [f"{prefix}: record must be an object"]

    for field in REQUIRED_STRING_FIELDS:
        if not is_non_empty_string(record.get(field)):
            errors.append(f'{prefix}: required field "{field}" must be a non-empty string')

    record_id = record.get("id")
    if is_non_empty_string(record_id):
        if record_id in seen_ids:
            errors.append(f'{prefix} ({record_id}): duplicate record id')
        seen_ids.add(record_id)

    file_value = record.get("file")
    if isinstance(file_value, str) and file_value:
        if file_value in seen_files:
            errors.append(f'{prefix} ({record_id or "unknown"}): duplicate file path "{file_value}"')
        seen_files.add(file_value)

    record_type = record.get("type")
    if record_type not in ("movie", "episode"):
        errors.append(f'{prefix}: type must be either "movie" or "episode"')

    if not is_valid_date(record.get("addedAt")):
        errors.append(f'{prefix}: addedAt must be a valid YYYY-MM-DD date')

    if "year" in record and not is_positive_integer(record["year"]):
        errors.append(f'{prefix}: year must be a positive integer when provided')
    if "tmdbId" in record and not is_positive_integer(record["tmdbId"]):
        errors.append(f'{prefix}: tmdbId must be a positive integer when provided')

    for field in OPTIONAL_STRING_FIELDS:
        if field in record and not is_non_empty_string(record[field]):
            errors.append(f'{prefix}: optional field "{field}" must be a non-empty string when provided')

    if "episodeTitle" in record and not isinstance(record["episodeTitle"], str):
        errors.append(f'{prefix}: optional field "episodeTitle" must be a string when provided')

    if record_type == "movie":
        movie = record.get("movie")
        if not is_plain_object(movie) or not isinstance(movie.get("slug"), str) or not SLUG_PATTERN.fullmatch(movie["slug"]):
            errors.append(f'{prefix}: movie records require a valid movie.slug')
        if any(field in record for field in ("series", "season", "episode", "episodeTitle")):
            errors.append(f'{prefix}: movie records must not contain television episode fields')
    elif record_type == "episode":
        series = record.get("series")
        if not is_plain_object(series) or not isinstance(series.get("slug"), str) or not SLUG_PATTERN.fullmatch(series["slug"]):
            errors.append(f'{prefix}: episode records require a valid series.slug')
        if not is_non_negative_integer(record.get("season")):
            errors.append(f'{prefix}: episode records require a non-negative integer season')
        if not is_positive_integer(record.get("episode")):
            errors.append(f'{prefix}: episode records require a positive integer episode number')
        if "movie" in record:
            errors.append(f'{prefix}: episode records must not contain a movie field')

    path_problem = path_error(file_value)
    if path_problem:
        errors.append(f'{prefix}: {path_problem}')
        return errors

    parts = file_value.split("/")
    if parts[0] != "subs":
        if catalogue_kind == "production" and file_value.startswith("tests/fixtures/"):
            errors.append(f'{prefix}: production catalogue must not reference fixture data or assets')
        else:
            errors.append(f'{prefix}: subtitle paths must be relative to the catalogue asset root (subs/)')
        return errors

    if record_type == "movie" and is_plain_object(record.get("movie")):
        slug = record["movie"].get("slug")
        if isinstance(slug, str) and SLUG_PATTERN.fullmatch(slug):
            if len(parts) != 4 or parts[1:3] != ["movies", slug]:
                errors.append(f'{prefix}: movie file must be inside subs/movies/<movie-slug>/')
    elif record_type == "episode" and is_plain_object(record.get("series")):
        slug = record["series"].get("slug")
        season = record.get("season")
        episode = record.get("episode")
        if (
            isinstance(slug, str)
            and SLUG_PATTERN.fullmatch(slug)
            and is_non_negative_integer(season)
            and is_positive_integer(episode)
        ):
            expected_directory = f"season-{season:02d}"
            if len(parts) != 5 or parts[1:4] != ["tv", slug, expected_directory]:
                errors.append(
                    f'{prefix}: episode file must be inside subs/tv/<series-slug>/{expected_directory}/'
                )
            elif len(parts) == 5:
                extension = Path(parts[-1]).suffix[1:]
                stem = parts[-1][:-(len(extension) + 1)]
                expected_prefix = f"{slug}.s{season:02d}e{episode:02d}."
                if not stem.startswith(expected_prefix):
                    errors.append(
                        f'{prefix}: episode filename must begin with {expected_prefix}<language>[.<release-slug>]'
                    )
                else:
                    tokens = stem[len(expected_prefix):].split(".")
                    if (
                        not tokens
                        or any(not LANGUAGE_TOKEN_PATTERN.fullmatch(token) for token in tokens)
                        or tokens[0] != str(record.get("language", "")).lower()
                    ):
                        errors.append(
                            f'{prefix}: episode filename language/release tokens must follow the documented lowercase pattern'
                        )

    extension = Path(parts[-1]).suffix[1:]
    format_value = record.get("format")
    if not isinstance(format_value, str) or format_value not in SUPPORTED_FORMATS or extension != format_value:
        errors.append(f'{prefix}: format must be srt, ass, or vtt and match the file extension')

    if catalogue_kind == "production":
        asset_root = (root / "subs").resolve()
        asset_path = (root / file_value).resolve()
    else:
        fixture_root = (root / "tests" / "fixtures").resolve()
        asset_root = (fixture_root / "subs").resolve()
        asset_path = (fixture_root / file_value).resolve()

    try:
        asset_path.relative_to(asset_root)
    except ValueError:
        errors.append(f'{prefix}: subtitle path resolves outside the permitted {catalogue_kind} asset directory')
        return errors

    if not asset_path.is_file():
        errors.append(f'{prefix}: subtitle asset does not exist: {file_value}')

    return errors


def validate_catalogue_data(
    data: Any,
    root: Path,
    catalogue_kind: str,
    catalogue_name: str,
    fixture_record_ids: set[str] | None = None,
    fixture_file_paths: set[str] | None = None,
) -> list[str]:
    errors: list[str] = []
    if catalogue_kind not in ("production", "fixture"):
        raise ValueError('catalogue_kind must be "production" or "fixture"')

    if not is_plain_object(data):
        return [f"{catalogue_name}: catalogue must be a JSON object"]

    if type(data.get("schemaVersion")) is not int:
        errors.append(f"{catalogue_name}: schemaVersion must be an integer")
    elif data["schemaVersion"] != 1:
        errors.append(f'{catalogue_name}: unsupported schemaVersion {data["schemaVersion"]}; expected 1')

    if not is_valid_date(data.get("updatedAt")):
        errors.append(f"{catalogue_name}: updatedAt must be a valid YYYY-MM-DD date")

    subtitles = data.get("subtitles")
    if not isinstance(subtitles, list):
        errors.append(f"{catalogue_name}: subtitles must be an array")
        return errors

    seen_ids: set[str] = set()
    seen_files: set[str] = set()
    fixture_record_ids = fixture_record_ids or set()
    fixture_file_paths = fixture_file_paths or set()

    for index, record in enumerate(subtitles):
        if catalogue_kind == "production" and is_plain_object(record):
            record_id = record.get("id")
            file_path = record.get("file")
            if isinstance(record_id, str) and record_id in fixture_record_ids:
                errors.append(
                    f'{catalogue_name}: record[{index}] ({record_id}): production catalogue must not contain a QA fixture record'
                )
            if isinstance(file_path, str) and file_path in fixture_file_paths:
                errors.append(
                    f'{catalogue_name}: record[{index}] ({record_id or "unknown"}): production catalogue must not reference a QA fixture asset path "{file_path}"'
                )

        errors.extend(
            f"{catalogue_name}: {message}"
            for message in validate_record(
                record, index, root, catalogue_kind, seen_ids, seen_files
            )
        )
    return errors


def reject_nonstandard_constant(value: str) -> None:
    raise ValueError(f"invalid JSON constant: {value}")


def validate_catalogue_file(
    catalogue_path: Path,
    root: Path,
    catalogue_kind: str,
    fixture_record_ids: set[str] | None = None,
    fixture_file_paths: set[str] | None = None,
) -> list[str]:
    try:
        with catalogue_path.open("r", encoding="utf-8") as catalogue_file:
            data = json.load(catalogue_file, parse_constant=reject_nonstandard_constant)
    except (OSError, UnicodeError, json.JSONDecodeError, ValueError) as error:
        return [f"{catalogue_path.relative_to(root)}: could not read valid JSON ({error})"]

    return validate_catalogue_data(
        data,
        root,
        catalogue_kind,
        catalogue_path.relative_to(root).as_posix(),
        fixture_record_ids,
        fixture_file_paths,
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--root",
        type=Path,
        default=Path(__file__).resolve().parents[1],
        help="repository root (defaults to the parent of the tests directory)",
    )
    args = parser.parse_args()
    root = args.root.resolve()

    production_path = root / "data" / "subtitles.json"
    fixture_path = root / "tests" / "fixtures" / "subtitles.json"
    errors: list[str] = []
    fixture_record_ids: set[str] = set()
    fixture_file_paths: set[str] = set()

    if not fixture_path.is_file():
        errors.append("tests/fixtures/subtitles.json: catalogue file is missing")
    else:
        errors.extend(validate_catalogue_file(fixture_path, root, "fixture"))
        try:
            with fixture_path.open("r", encoding="utf-8") as fixture_file:
                fixture_data = json.load(
                    fixture_file, parse_constant=reject_nonstandard_constant
                )
            if is_plain_object(fixture_data) and isinstance(fixture_data.get("subtitles"), list):
                for record in fixture_data["subtitles"]:
                    if is_plain_object(record):
                        if isinstance(record.get("id"), str):
                            fixture_record_ids.add(record["id"])
                        if isinstance(record.get("file"), str):
                            fixture_file_paths.add(record["file"])
        except (OSError, UnicodeError, json.JSONDecodeError, ValueError):
            pass

    if not production_path.is_file():
        errors.append("data/subtitles.json: catalogue file is missing")
    else:
        errors.extend(
            validate_catalogue_file(
                production_path,
                root,
                "production",
                fixture_record_ids,
                fixture_file_paths,
            )
        )

    if errors:
        print("\n".join(f"ERROR: {message}" for message in errors), file=sys.stderr)
        print(f"Catalogue validation failed with {len(errors)} error(s).", file=sys.stderr)
        return 1

    print("Catalogue validation passed for production and QA fixture catalogues.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
