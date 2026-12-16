import unittest

from core.policy import pack, parse_answer, strict_label


class ParsingTests(unittest.TestCase):
    def test_supported_explicit_formats(self):
        cases = {'{"decision":"A"}': 'A', '```json\n{"decision":"B"}\n```': 'B',
                 '**Yes.**': 'A', 'No': 'B', 'Explanation.\nAnswer: B': 'B',
                 'Answer: A (Yes)': 'A', 'Answer: A\nAnswer: Yes': 'A'}
        for text, expected in cases.items():
            with self.subTest(text=text):
                self.assertEqual(parse_answer(text)[0], expected)

    def test_conflicting_or_absent_labels_are_not_successes(self):
        for text in ('Answer: A\nAnswer: B', 'Answer: A or B', 'Answer: A (No)',
                     'Answer: A\nAnswer: undecided', 'There is no explicit answer.', ''):
            with self.subTest(text=text):
                self.assertIsNone(parse_answer(text)[0])

    def test_json_rejects_duplicate_keys_extra_fields_and_arrays(self):
        for text in ('{"decision":"A","decision":"B"}', '{"decision":"A","extra":1}',
                     '[{"decision":"A"}]', '{"decision":"Yes"}', '{"decision":null}'):
            self.assertIsNone(strict_label(text))

    def test_pack_is_exact_and_cannot_fabricate_missing_decisions(self):
        self.assertEqual(pack('A'), '{"decision":"A"}')
        self.assertEqual(pack('B'), '{"decision":"B"}')
        self.assertIsNone(pack(None))


if __name__ == '__main__':
    unittest.main()
