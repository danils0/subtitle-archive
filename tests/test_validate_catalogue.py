"""Standard-library tests for the repository catalogue validator."""

import json
import tempfile
import unittest
from pathlib import Path

from validate_catalogue import validate_catalogue_data, validate_catalogue_file


class CatalogueValidatorTests(unittest.TestCase):
    def setUp(self):
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary_directory.name)
        self.catalogue_kind = "production"
        self.catalogue_name = "data/subtitles.json"
        self.valid_record = {
            "id": "movie-demo-en-srt",
            "type": "movie",
            "title": "Demo",
            "language": "en",
            "format": "srt",
            "file": "subs/movies/demo/demo.en.srt",
            "addedAt": "2026-12-02",
            "movie": {"slug": "demo"},
        }
        self.write_asset(self.valid_record["file"])

    def tearDown(self):
        self.temporary_directory.cleanup()

    def write_asset(self, relative_path, content="subtitle fixture"):
        path = self.root / relative_path
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
        return path

    def validate(self, records=None, kind=None):
        data = {
            "schemaVersion": 1,
            "updatedAt": "2026-12-02",
            "subtitles": [self.valid_record.copy()] if records is None else records,
        }
        return validate_catalogue_data(
            data,
            self.root,
            kind or self.catalogue_kind,
            self.catalogue_name,
        )

    def episode_record(self, **overrides):
        record = {
            "id": "episode-demo-s01e02-en-vtt",
            "type": "episode",
            "title": "Demo Series",
            "language": "en",
            "format": "vtt",
            "file": "subs/tv/demo-series/season-01/demo-series.s01e02.en.vtt",
            "addedAt": "2026-12-02",
            "series": {"slug": "demo-series"},
            "season": 1,
            "episode": 2,
        }
        record.update(overrides)
        self.write_asset(record["file"])
        return record

    def test_accepts_valid_production_movie_and_episode_records(self):
        errors = self.validate([self.valid_record, self.episode_record()])
        self.assertEqual(errors, [])

    def test_accepts_fixture_paths_under_fixture_asset_root(self):
        fixture_record = self.valid_record.copy()
        fixture_record["file"] = "subs/movies/demo/demo.en.srt"
        self.write_asset("tests/fixtures/" + fixture_record["file"])
        errors = self.validate([fixture_record], kind="fixture")
        self.assertEqual(errors, [])

    def test_rejects_malformed_json(self):
        catalogue = self.root / "data" / "subtitles.json"
        catalogue.parent.mkdir(parents=True)
        catalogue.write_text("{ invalid", encoding="utf-8")
        errors = validate_catalogue_file(catalogue, self.root, "production")
        self.assertTrue(any("valid JSON" in error for error in errors))

    def test_rejects_invalid_top_level_structure_and_schema(self):
        errors = validate_catalogue_data(
            {"schemaVersion": True, "updatedAt": "2026-02-30", "subtitles": {}},
            self.root,
            "production",
            self.catalogue_name,
        )
        self.assertTrue(any("schemaVersion" in error for error in errors))
        self.assertTrue(any("updatedAt" in error for error in errors))
        self.assertTrue(any("subtitles must be an array" in error for error in errors))

    def test_rejects_missing_required_and_incorrectly_typed_fields(self):
        record = self.valid_record.copy()
        del record["title"]
        record["language"] = 12
        errors = self.validate([record])
        self.assertTrue(any('required field "title"' in error for error in errors))
        self.assertTrue(any('required field "language"' in error for error in errors))

    def test_rejects_non_string_format_without_crashing(self):
        record = self.valid_record.copy()
        record["format"] = ["srt"]
        errors = self.validate([record])
        self.assertTrue(any("format must be srt, ass, or vtt" in error for error in errors))

    def test_rejects_invalid_optional_field_types(self):
        record = self.valid_record.copy()
        record["year"] = True
        record["release"] = 7
        errors = self.validate([record])
        self.assertTrue(any("year must be a positive integer" in error for error in errors))
        self.assertTrue(any('optional field "release"' in error for error in errors))

    def test_rejects_duplicate_identifiers_and_paths(self):
        duplicate = self.valid_record.copy()
        duplicate["title"] = "Second variant"
        errors = self.validate([self.valid_record, duplicate])
        self.assertTrue(any("duplicate record id" in error for error in errors))
        self.assertTrue(any("duplicate file path" in error for error in errors))

    def test_rejects_unsupported_extension_and_format_mismatch(self):
        unsupported = self.valid_record.copy()
        unsupported["file"] = "subs/movies/demo/demo.en.txt"
        self.write_asset(unsupported["file"])
        errors = self.validate([unsupported])
        self.assertTrue(any("unsupported subtitle extension" in error for error in errors))

        mismatched = self.valid_record.copy()
        mismatched["format"] = "vtt"
        errors = self.validate([mismatched])
        self.assertTrue(any("format must be srt, ass, or vtt" in error for error in errors))

    def test_rejects_missing_subtitle_asset(self):
        record = self.valid_record.copy()
        record["file"] = "subs/movies/demo/missing.en.srt"
        errors = self.validate([record])
        self.assertTrue(any("subtitle asset does not exist" in error for error in errors))

    def test_rejects_path_traversal(self):
        record = self.valid_record.copy()
        record["file"] = "subs/movies/demo/../../outside.en.srt"
        errors = self.validate([record])
        self.assertTrue(any("traversal" in error for error in errors))

    def test_rejects_absolute_and_non_normalized_paths(self):
        for invalid_path in ("/subs/movies/demo/demo.en.srt", "subs\\movies\\demo\\demo.en.srt"):
            record = self.valid_record.copy()
            record["file"] = invalid_path
            errors = self.validate([record])
            self.assertTrue(any("repository-relative path" in error for error in errors))

    def test_rejects_production_references_to_fixture_assets(self):
        record = self.valid_record.copy()
        record["file"] = "tests/fixtures/subs/movies/demo/demo.en.srt"
        errors = self.validate([record], kind="production")
        self.assertTrue(any("must not reference fixture" in error for error in errors))

    def test_rejects_production_records_matching_fixture_records(self):
        fixture_record = self.valid_record.copy()
        fixture_record["id"] = "qa-fixture-movie"
        fixture_record["file"] = "subs/movies/qa-fixture/qa-fixture.en.srt"
        fixture_record["movie"] = {"slug": "qa-fixture"}
        self.write_asset("tests/fixtures/" + fixture_record["file"])
        production_copy = fixture_record.copy()
        errors = validate_catalogue_data(
            {
                "schemaVersion": 1,
                "updatedAt": "2026-12-02",
                "subtitles": [production_copy],
            },
            self.root,
            "production",
            self.catalogue_name,
            {fixture_record["id"]},
            {fixture_record["file"]},
        )
        self.assertTrue(any("QA fixture record" in error for error in errors))
        self.assertTrue(any("QA fixture asset path" in error for error in errors))

    def test_rejects_symlink_escape_from_production_asset_root(self):
        target = self.write_asset("tests/fixtures/subs/movies/demo/hidden.en.srt")
        link = self.root / "subs" / "movies" / "demo" / "linked.en.srt"
        link.symlink_to(target)
        record = self.valid_record.copy()
        record["file"] = "subs/movies/demo/linked.en.srt"
        errors = self.validate([record])
        self.assertTrue(any("resolves outside the permitted production asset directory" in error for error in errors))

    def test_fixture_catalogue_cannot_resolve_assets_from_production_subs(self):
        record = self.valid_record.copy()
        errors = self.validate([record], kind="fixture")
        self.assertTrue(any("subtitle asset does not exist" in error for error in errors))

    def test_rejects_directory_and_episode_filename_convention_mismatches(self):
        record = self.episode_record()
        record["file"] = "subs/tv/another-series/season-02/wrong-name.srt"
        self.write_asset(record["file"])
        errors = self.validate([record])
        self.assertTrue(any("episode file must be inside" in error for error in errors))

    def test_rejects_episode_filename_language_mismatch(self):
        record = self.episode_record()
        record["file"] = "subs/tv/demo-series/season-01/demo-series.s01e02.uk.vtt"
        self.write_asset(record["file"])
        errors = self.validate([record])
        self.assertTrue(any("language/release tokens" in error for error in errors))

    def test_rejects_invalid_movie_slug_and_episode_number_types(self):
        movie = self.valid_record.copy()
        movie["movie"] = {"slug": "Not Valid"}
        episode = self.episode_record(season="1")
        errors = self.validate([movie, episode])
        self.assertTrue(any("valid movie.slug" in error for error in errors))
        self.assertTrue(any("non-negative integer season" in error for error in errors))


if __name__ == "__main__":
    unittest.main()
