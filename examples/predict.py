"""Run one request; no experiments, timing reports, or raw generation logs."""

import argparse
import json
from pathlib import Path

from core import decide
from core.model import ModelBackend


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model', choices=['qwen', 'gpt'], required=True)
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--checkpoint', type=Path)
    parser.add_argument('--local-files-only', action='store_true')
    args = parser.parse_args()
    request = json.loads(args.input.read_text(encoding='utf-8-sig'))
    backend = ModelBackend.load(args.model, checkpoint=args.checkpoint, local_files_only=args.local_files_only)
    result = decide(backend, request['messages'])
    print(result.response if result.complete else json.dumps({'decision': None, 'complete': False, 'reason': result.reason}))


if __name__ == '__main__':
    main()
