"""Two-candidate FP64 normalization; model projection is performed in FP32."""

from dataclasses import dataclass
import math


@dataclass(frozen=True)
class Candidate:
    label: str | None
    score: float | None
    tie: bool = False


@dataclass(frozen=True)
class Thresholds:
    A: float
    B: float

    def __post_init__(self):
        for value in (self.A, self.B):
            if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or not 0 <= value <= 1:
                raise ValueError("Thresholds must be finite numbers in [0, 1].")

    def accepts(self, candidate: Candidate) -> bool:
        return bool(candidate.label in ("A", "B") and not candidate.tie
                    and candidate.score is not None and math.isfinite(candidate.score)
                    and candidate.score >= getattr(self, candidate.label))


def normalize_logits(logits) -> Candidate:
    """Match the manuscript's CPU FP64 softmax, including rejected ties."""
    if logits is None or len(logits) != 2 or not all(math.isfinite(x) for x in logits):
        return Candidate(None, None)
    import torch

    a, b = logits
    score = max(torch.tensor([a, b], device="cpu", dtype=torch.float64).softmax(0).tolist())
    return Candidate("A" if a >= b else "B", score, a == b)
