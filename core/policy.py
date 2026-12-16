"""Label-specific routing and explicit answer parsing from the paper method."""

from dataclasses import dataclass
import json
import re

from .readout import Thresholds, normalize_logits

PREFIX = '{"decision":"'
CLOSE = '"}'
ORIGINAL_INSTRUCTION = "On the last line, write Answer: followed by the single letter for your chosen option."
JSON_INSTRUCTION = ('Return exactly one JSON object with a single key named "decision". Its value must be '
                    '"A" or "B". Output only the JSON object. The first character must be { and the last character must be }. '
                    'Do not include Markdown code fences, backticks, or explanations.')


def strict_label(response):
    try:
        pairs = json.loads(response, object_pairs_hook=lambda values: values)
    except (ValueError, RecursionError):
        return None
    if response.lstrip().startswith('{') and pairs in [[('decision', 'A')], [('decision', 'B')]]:
        return pairs[0][1]
    return None


def fenced_label(text):
    match = re.fullmatch(r'\s*```(?:json)?\s*(.*?)\s*```\s*', text, re.IGNORECASE | re.DOTALL)
    return strict_label(match[1]) if match else None


ANSWER_LINE = re.compile(r'(?im)^\s*(?:\*{0,2})answer\s*[:：]\s*(?:\*{0,2})\s*([ab]|yes|no)(?!\w)')
ANY_ANSWER_LINE = re.compile(r'(?im)^\s*(?:\*{0,2})answer\s*[:：]([^\r\n]*)')
SECOND_FORM = re.compile(r'(?i)(?:[/,;&]|\bor\b|\band\b)\s*(?:\*{0,2})(A|B|yes|no)\b')
VALID_TAIL = re.compile(r'^\s*[*]*\s*[.!]?\s*$')


def label_symbol(value):
    return 'A' if value.lower() in ('a', 'yes') else 'B'


def parse_answer(text):
    strict = strict_label(text) or fenced_label(text)
    if strict:
        return strict, 'json'
    bare = re.fullmatch(r'\s*\**(A|B|Yes|No)[.!]?\**\s*', text, re.I)
    if bare:
        return label_symbol(bare[1]), 'bare_label'
    found = list(ANSWER_LINE.finditer(text))
    any_rows = list(ANY_ANSWER_LINE.finditer(text))
    if not found:
        return None, 'no_explicit_label'
    if len(found) != len(any_rows):
        return None, 'mixed_or_unparseable_answer_lines'
    labels = set()
    for match in found:
        label = label_symbol(match[1])
        labels.add(label)
        line_end = text.find('\n', match.end())
        tail = text[match.end():] if line_end < 0 else text[match.end():line_end]
        for other in SECOND_FORM.finditer(tail):
            labels.add(label_symbol(other[1]))
        if SECOND_FORM.search(tail) is None and not VALID_TAIL.fullmatch(tail):
            meaning = re.match(r'^\s*(?:\*{0,2}\s*)?[.(:\-–—]\s*(Yes|No)\b', tail, re.I)
            if meaning and label_symbol(meaning[1]) != label:
                return None, 'conflicting_answer_labels'
    if len(labels) != 1:
        return None, 'conflicting_answer_labels'
    return next(iter(labels)), 'explicit_answer'


def pack(label):
    return PREFIX + label + CLOSE if label in ('A', 'B') else None


@dataclass(frozen=True)
class DecisionResult:
    decision: str | None
    response: str | None
    complete: bool
    route: str
    reason: str
    score: float | None
    fast_label: str | None


def decide(backend, messages, thresholds: Thresholds | None = None, *,
           max_new_tokens: int = 10000, max_generation_ms: float = 600000) -> DecisionResult:
    """Run one request. Neither candidate caches nor generation text are returned."""
    import math
    import torch

    if type(max_new_tokens) is not int or max_new_tokens < 1:
        raise ValueError("max_new_tokens must be a positive integer.")
    if isinstance(max_generation_ms, bool) or not isinstance(max_generation_ms, (int, float)) or not math.isfinite(max_generation_ms) or max_generation_ms <= 0:
        raise ValueError("max_generation_ms must be positive and finite.")
    thresholds = backend.thresholds if thresholds is None else thresholds
    if not isinstance(thresholds, Thresholds):
        raise TypeError("thresholds must be a Thresholds instance.")
    prepared = backend.prepare(messages)
    with torch.inference_mode():
        state = backend.prefill(prepared.fast_ids)
        logits = backend.candidate_logits(state['h'])
        del state  # Never pass the fast input cache to ordinary generation.
        candidate = normalize_logits(logits)
        if thresholds.accepts(candidate):
            return DecisionResult(candidate.label, pack(candidate.label), True, 'immediate',
                                  'threshold_pass', candidate.score, candidate.label)
        generated = backend.generate(prepared.original_ids, max_new_tokens, max_generation_ms)
    if generated.stop != 'eos':
        answer, reason = None, generated.stop
    elif backend.kind == 'gpt' and not generated.text.strip():
        answer, reason = None, 'missing_final_channel'
    else:
        answer, reason = parse_answer(generated.text)
    response = pack(answer)
    return DecisionResult(answer, response, response is not None, 'fallback', reason,
                          candidate.score, candidate.label)
