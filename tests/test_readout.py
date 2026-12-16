import math
import unittest

from core.readout import Candidate, Thresholds, normalize_logits


class ReadoutTests(unittest.TestCase):
    def test_fp64_normalization_of_saved_logits(self):
        candidate = normalize_logits([26.65938949584961, 24.76540756225586])
        self.assertEqual(candidate.label, 'A')
        self.assertEqual(candidate.score, 0.8692088817942915)

    def test_threshold_boundary_and_label_specific_cut(self):
        cuts = Thresholds(0.8, 0.65)
        self.assertTrue(cuts.accepts(Candidate('A', 0.8)))
        self.assertFalse(cuts.accepts(Candidate('A', math.nextafter(0.8, 0))))
        self.assertTrue(cuts.accepts(Candidate('B', 0.65)))
        self.assertFalse(cuts.accepts(Candidate('B', math.nextafter(0.65, 0))))

    def test_ties_and_nonfinite_logits_are_not_accepted(self):
        cuts = Thresholds(0, 0)
        self.assertFalse(cuts.accepts(normalize_logits([2, 2])))
        for values in (None, [], [1], [math.nan, 1], [1, math.inf], [-math.inf, 1]):
            self.assertFalse(cuts.accepts(normalize_logits(values)))

    def test_extreme_logits_remain_finite(self):
        self.assertEqual(normalize_logits([-1e30, 1e30]).score, 1)
        self.assertEqual(normalize_logits([-1e30, 1e30]).label, 'B')

    def test_invalid_thresholds_are_input_errors(self):
        for cut in (math.nan, math.inf, -0.1, 1.1, True, '0.8'):
            with self.assertRaises(ValueError):
                Thresholds(cut, 0.5)


if __name__ == '__main__':
    unittest.main()
