"""Regression checks for malformed metadata, addresses and section boundaries."""
import tempfile
from pathlib import Path
import unittest

import lore_format as lore


class LoreFormatTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.original = (lore.DOCS / 'race_deymi.md').read_text(encoding='utf-8')

    def validate(self, body):
        # Preserve the pilot’s real cross-article navigation in the temporary fixture.
        with tempfile.TemporaryDirectory() as tmp:
            for source in lore.DOCS.glob('*.md'):
                (Path(tmp) / source.name).symlink_to(source)
            path = Path(tmp) / 'article.md'
            path.write_text(body, encoding='utf-8')
            return lore.validate_article(path)

    def test_pilot_is_valid(self):
        self.assertEqual(self.validate(self.original), [])

    def test_duplicate_metadata_is_rejected(self):
        with self.assertRaisesRegex(ValueError, 'duplicate metadata'):
            lore.metadata('---\nid: "race.a"\nid: "race.b"\n---\n')

    def test_yaml_type_coercion_is_not_accepted(self):
        with self.assertRaises(ValueError):
            lore.metadata('---\nstatus: true\n---\n')

    def test_duplicate_anchor_is_rejected(self):
        damaged = self.original.replace('id="biology.reproduction"', 'id="overview"')
        self.assertTrue(any('unique explicit anchor' in e for e in self.validate(damaged)))

    def test_broken_section_reference_is_rejected(self):
        self.assertTrue(any('broken section link' in e for e in self.validate(
            self.original + '\n[missing](#not-a-section)\n')))

    def test_unknown_status_is_rejected(self):
        damaged = self.original.replace('section-status: filled', 'section-status: complete', 1)
        self.assertTrue(any('section status' in e for e in self.validate(damaged)))

    def test_required_slot_cannot_silently_disappear(self):
        damaged = self.original.replace('### III.12. Система размножения', '### Размножение')
        self.assertTrue(any('missing section slot: III.12' in e for e in self.validate(damaged)))

    def test_fixed_id_cannot_change_with_title(self):
        damaged = self.original.replace('id="biology.reproduction"', 'id="biology.eggs"')
        self.assertTrue(any('expected stable id biology.reproduction' in e for e in self.validate(damaged)))

    def test_section_bounds_exclude_next_section(self):
        sections = lore.parse_sections(self.original, markdown=True)
        item = next(s for s in sections if s['id'] == 'biology.reproduction')
        body = '\n'.join(self.original.splitlines()[item['line'] - 1:item['end_line']])
        self.assertIn('Яйцекладущие', body)
        self.assertNotIn('III.13.', body)
        parent = next(s for s in sections if s['id'] == 'biology')
        self.assertLess(parent['line'], item['line'])
        self.assertGreater(parent['end_line'], item['end_line'])

    def test_specific_legacy_section_beats_a_group_range(self):
        doc = {'sections': [
            {'id': 'group.x-5-x-17', 'slots': ['X.5', 'X.6']},
            {'id': 'society.kinship', 'slots': ['X.5']},
        ]}
        self.assertEqual(lore.select_sections(doc, 'X.5')[0]['id'], 'society.kinship')
        self.assertEqual(lore.select_sections(doc, 'society.kinship')[0]['slots'], ['X.5'])

    def test_all_current_race_documents_are_markdown(self):
        catalog = lore.build_catalog()
        races = [d for d in catalog['documents'] if d['type'] == 'race']
        self.assertEqual(len(races), 19)
        self.assertTrue(all(d['format'] == 'markdown' and d['schema'] == 'race-1' for d in races))
        for doc in races:
            self.assertEqual(lore.validate_article(lore.ROOT / doc['path']), [], doc['id'])
            self.assertTrue(doc['aliases'], doc['id'])

    def test_nested_architecture_does_not_duplicate_biology_slot(self):
        text = (lore.DOCS / 'race_ii_drevnih.md').read_text(encoding='utf-8')
        sections = lore.parse_sections(text, markdown=True)
        biology = next(s for s in sections if s['id'] == 'biology')
        architecture = next(s for s in sections if s['id'] == 'architecture')
        self.assertEqual(biology['slots'], ['III'])
        self.assertNotIn('III', architecture['slots'])
        self.assertIn('III.12', architecture['slots'])
        self.assertEqual(architecture['level'], 3)
        self.assertGreater(architecture['line'], biology['line'])

    def test_standalone_architecture_covers_biology_slot(self):
        text = (lore.DOCS / 'race_kayreny.md').read_text(encoding='utf-8')
        architecture = next(s for s in lore.parse_sections(text, markdown=True) if s['id'] == 'architecture')
        self.assertIn('III', architecture['slots'])
        self.assertEqual(architecture['level'], 2)

    def test_legacy_document_ids_remain_stable(self):
        catalog = lore.build_catalog()
        ids = {d['id'] for d in catalog['documents']}
        self.assertIn('race.homo_syntheticus', ids)
        self.assertIn('race.ii_drevnih', ids)

    def test_all_current_references_use_their_own_schema(self):
        references = [d for d in lore.build_catalog()['documents'] if d['type'] == 'reference']
        # The source hierarchy is an editorial policy page using the legacy format.
        expected = {
            path.relative_to(lore.ROOT).as_posix()
            for path in lore.DOCS.glob('reference_*.md')
            if path.name != 'reference_source_canon_hierarchy.md'
        }
        self.assertEqual({doc['path'] for doc in references}, expected)
        for doc in references:
            self.assertEqual(doc['schema'], 'reference-1')
            self.assertEqual(lore.validate_article(lore.ROOT / doc['path']), [], doc['id'])
            self.assertIsInstance(doc['aliases'], list)

    def test_reference_supplement_labels_are_not_truncated(self):
        doc = next(d for d in lore.build_catalog()['documents'] if d['id'] == 'reference.gipersfera')
        main = lore.select_sections(doc, 'I.2')[0]
        supplement = lore.select_sections(doc, 'I.2-доп')[0]
        self.assertNotEqual(main['id'], supplement['id'])
        self.assertEqual(supplement['id'], 'theory.holding-field')
        self.assertEqual(supplement['slots'], [])
        self.assertEqual(supplement['labels'], ['I.2-доп'])

    def test_reference_does_not_require_race_biology_slots(self):
        text = (lore.DOCS / 'reference_history_extended.md').read_text(encoding='utf-8')
        sections = lore.parse_sections(text, markdown=True)
        self.assertTrue(all(not s['slots'] for s in sections))
        self.assertEqual(lore.validate_article(lore.DOCS / 'reference_history_extended.md'), [])

    def test_unsupported_schema_is_rejected(self):
        with self.assertRaisesRegex(ValueError, 'unsupported document schema'):
            lore.load_schema('../../unrelated')

    def test_cross_document_fragment_is_checked(self):
        with tempfile.TemporaryDirectory() as tmp:
            for source in lore.DOCS.glob('*.md'):
                (Path(tmp) / source.name).symlink_to(source)
            path = Path(tmp) / 'article.md'
            other = Path(tmp) / 'other.md'
            other.write_text(self.original, encoding='utf-8')
            path.write_text(self.original + '\n[missing](other.md#not-a-section)\n', encoding='utf-8')
            self.assertTrue(any('broken section link: other.md#not-a-section' in e for e in lore.validate_article(path)))

    def test_range_closure_covers_all_three_gameplay_slots(self):
        sections = lore.parse_sections(self.original, markdown=True)
        gameplay = next(s for s in sections if s['id'] == 'gameplay')
        self.assertEqual(gameplay['slots'], ['XIV', 'XV', 'XVI'])
        self.assertEqual(gameplay['status'], 'needs_development')


if __name__ == '__main__':
    unittest.main()
