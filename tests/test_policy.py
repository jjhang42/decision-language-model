import json
from pathlib import Path
import subprocess
import sys
import unittest
import weakref

from core import decide, Thresholds
from core.model import Generation, PreparedInputs, validate_messages
from core.policy import ORIGINAL_INSTRUCTION


class Cache:
    pass


class FakeBackend:
    thresholds = Thresholds(0.8, 0.65)
    kind = 'qwen'

    def __init__(self, logits=(3.0, 0.0), generated=Generation('Answer: B', 'eos')):
        self.logits, self.generated, self.generated_ids = logits, generated, None

    def prepare(self, messages):
        return PreparedInputs([1, 2], [1, 3, 4])

    def prefill(self, ids):
        assert ids == [1, 3, 4]
        cache = Cache()
        self.cache = weakref.ref(cache)
        return {'h': None, 'cache': cache}

    def candidate_logits(self, hidden):
        return self.logits

    def generate(self, ids, max_new_tokens, max_generation_ms):
        assert self.cache() is None, 'Fast input cache was not discarded.'
        self.generated_ids = ids
        return self.generated


class PolicyTests(unittest.TestCase):
    def test_immediate_path_does_not_call_generation(self):
        backend = FakeBackend()
        result = decide(backend, [])
        self.assertEqual((result.route, result.response, result.complete), ('immediate', '{"decision":"A"}', True))
        self.assertIsNone(backend.generated_ids)
        self.assertIsNone(backend.cache())

    def test_fallback_discards_cache_and_uses_original_input(self):
        backend = FakeBackend((0.1, 0.0))
        result = decide(backend, [])
        self.assertEqual(backend.generated_ids, [1, 2])
        self.assertEqual((result.route, result.decision, result.complete), ('fallback', 'B', True))

    def test_ties_and_nonfinite_scores_fall_back(self):
        for values in ((1, 1), (float('nan'), 1), (1, float('inf'))):
            result = decide(FakeBackend(values), [], Thresholds(0, 0))
            self.assertEqual(result.route, 'fallback')

    def test_unfinished_generation_is_not_parsed_as_a_valid_response(self):
        for stop in ('token_limit', 'time_limit', 'context_limit', 'tool_call'):
            result = decide(FakeBackend((0, 0), Generation('{"decision":"A"}', stop)), [])
            self.assertEqual((result.complete, result.decision, result.response), (False, None, None))
            self.assertEqual(result.reason, stop)

    def test_gpt_requires_final_channel_content(self):
        backend = FakeBackend((0, 0), Generation('', 'eos'))
        backend.kind = 'gpt'
        result = decide(backend, [])
        self.assertEqual(result.reason, 'missing_final_channel')
        self.assertFalse(result.complete)

    def test_invalid_limits_fail_before_inference(self):
        for limits in ({'max_new_tokens': 0}, {'max_new_tokens': True}, {'max_generation_ms': float('nan')}):
            with self.assertRaises(ValueError):
                decide(FakeBackend(), [], **limits)

    def test_import_does_not_import_torch_or_transformers(self):
        code = 'import core,core.model,sys; assert "torch" not in sys.modules; assert "transformers" not in sys.modules'
        subprocess.run([sys.executable, '-c', code], cwd=Path(__file__).resolve().parents[1], check=True)

    def test_request_validation_is_explicit_and_preserves_original_messages(self):
        messages = [{'role': 'system', 'content': ORIGINAL_INSTRUCTION}, {'role': 'user', 'content': 'A case.'}]
        copy = json.loads(json.dumps(messages))
        self.assertEqual(validate_messages(messages), copy)
        self.assertEqual(messages, copy)
        for invalid in ([], [{'role': 'user', 'content': 'x'}], [{'role': 'system', 'content': 'x'}, messages[1]]):
            with self.assertRaises(ValueError):
                validate_messages(invalid)


if __name__ == '__main__':
    unittest.main()
