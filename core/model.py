"""Pinned model backends. Importing this module does not import Torch or load models."""

from dataclasses import dataclass
import json
from pathlib import Path
from time import perf_counter_ns

from .policy import PREFIX, CLOSE, ORIGINAL_INSTRUCTION, JSON_INSTRUCTION
from .readout import Thresholds

FINAL = '<|channel|>final<|message|>'


def _windows_triton_runtime():
    """Use the installed Triton compiler; change only this Python process."""
    import importlib.util
    import os

    if os.name != 'nt':
        return
    spec = importlib.util.find_spec('triton')
    if spec is not None and spec.origin:
        compiler = Path(spec.origin).parent / 'runtime/tcc/tcc.exe'
        if compiler.is_file() and 'CC' not in os.environ:
            os.environ['CC'] = str(compiler)
            os.environ.pop('CUDA_PATH', None)
    # Native Triton getenv expects UTF-8. Reassign inherited Windows paths
    # through Python so non-ASCII working directories retain their encoding.
    for key in ('CC', 'TRITON_CACHE_DIR', 'TRITON_DUMP_DIR', 'TRITON_OVERRIDE_DIR', 'TMP', 'TEMP'):
        if key in os.environ:
            os.environ[key] = os.environ[key]


@dataclass(frozen=True)
class PreparedInputs:
    original_ids: list[int]
    fast_ids: list[int]


@dataclass(frozen=True)
class Generation:
    text: str
    stop: str


def config_for(kind):
    configs = json.loads((Path(__file__).resolve().parents[1] / 'configs/models.json').read_text(encoding='utf-8'))
    if kind not in configs:
        raise ValueError("model must be 'qwen' or 'gpt'.")
    return configs[kind]


def validate_messages(messages):
    if not isinstance(messages, list) or len(messages) != 2:
        raise ValueError("Provide exactly one system message and one user message.")
    result = []
    for message, role in zip(messages, ('system', 'user')):
        if not isinstance(message, dict) or message.get('role') != role or not isinstance(message.get('content'), str) or not message['content'].strip():
            raise ValueError("Messages must contain nonempty system and user text, in that order.")
        result.append({'role': role, 'content': message['content']})
    if result[0]['content'].count(ORIGINAL_INSTRUCTION) != 1:
        raise ValueError("The system message must contain ORIGINAL_INSTRUCTION exactly once; see examples/request.json.")
    return result


class ModelBackend:
    @classmethod
    def load(cls, kind, *, checkpoint=None, local_files_only=False):
        config = config_for(kind)
        if kind == 'gpt':
            _windows_triton_runtime()
        import torch
        from transformers import AutoTokenizer, AutoModelForCausalLM, Qwen3_5ForCausalLM

        if not torch.cuda.is_available():
            raise RuntimeError("Model inference requires a CUDA GPU.")
        torch.set_num_threads(4)
        torch.set_float32_matmul_precision('highest')
        torch.backends.cuda.matmul.allow_tf32 = False
        torch.backends.cuda.matmul.allow_bf16_reduced_precision_reduction = True
        location = str(checkpoint) if checkpoint is not None else config['model_id']
        options = {'local_files_only': local_files_only}
        if checkpoint is None:
            options['revision'] = config['revision']
        tok = AutoTokenizer.from_pretrained(location, **options)
        if kind == 'qwen':
            tok.padding_side = 'left'
            model = Qwen3_5ForCausalLM.from_pretrained(location, dtype=torch.bfloat16,
                                                      attn_implementation='sdpa', **options).to('cuda')
        else:
            from transformers.utils import is_kernels_available, is_triton_available
            if not is_kernels_available() or not is_triton_available('3.4.0'):
                raise RuntimeError("Native MXFP4 inference requires kernels and Triton; see requirements.txt.")
            model = AutoModelForCausalLM.from_pretrained(location, device_map={'': 'cuda:0'},
                                                        dtype='auto', attn_implementation='eager', **options)
            if not getattr(model, 'hf_quantizer', None) or model.hf_quantizer.quantization_config.dequantize:
                raise ValueError("GPT-OSS must use the native MXFP4 checkpoint without dequantization.")
        return cls(kind, tok, model, config)

    def __init__(self, kind, tokenizer, model, config):
        import torch

        self.torch, self.kind, self.tokenizer = torch, kind, tokenizer
        self.model = model.eval().requires_grad_(False)
        self.config = config
        self.thresholds = Thresholds(**config['thresholds'])
        self.context_limit = model.config.get_text_config().max_position_embeddings
        head = model.get_output_embeddings()
        self.weight, self.bias = head.weight.detach(), None if head.bias is None else head.bias.detach()
        if self.weight.dtype != torch.bfloat16:
            raise ValueError("The pinned model must have a BF16 output projection.")
        if any(p.requires_grad or p.device.type != 'cuda' for p in model.parameters()):
            raise ValueError("All parameters must be frozen and on CUDA.")
        label_ids = [tokenizer.encode(label, add_special_tokens=False) for label in 'AB']
        if any(len(ids) != 1 for ids in label_ids) or label_ids[0] == label_ids[1]:
            raise ValueError("A and B must be distinct single tokens.")
        self.label_ids = [ids[0] for ids in label_ids]
        index = torch.tensor(self.label_ids, device=self.weight.device, dtype=torch.long)
        with torch.inference_mode():
            self.rows32 = self.weight.index_select(0, index).contiguous().float()
            self.bias32 = None if self.bias is None else self.bias.index_select(0, index).contiguous().float()
        eos = model.generation_config.eos_token_id
        self.stops = set(eos if isinstance(eos, list) else [eos])
        if kind == 'qwen':
            self.stops.add(tokenizer.eos_token_id)
        self.stops.discard(None)
        if sorted(self.stops) != config['stop_ids']:
            raise ValueError("Checkpoint stop tokens differ from the pinned configuration.")
        self.call = tokenizer.convert_tokens_to_ids('<|call|>') if kind == 'gpt' else None
        self.template = tokenizer.chat_template
        if kind == 'gpt':
            date_call = 'strftime_now("%Y-%m-%d")'
            if not isinstance(self.template, str) or self.template.count(date_call) != 1:
                raise ValueError("Expected the pinned Harmony template with one date placeholder.")
            self.template = self.template.replace(date_call, '"' + config['prompt_date'] + '"')

    def render(self, messages, *, fast):
        messages = validate_messages(messages)
        if fast:
            messages[0]['content'] = messages[0]['content'].replace(ORIGINAL_INSTRUCTION, JSON_INSTRUCTION)
        if self.kind == 'gpt':
            messages[0]['role'] = 'developer'
            text = self.tokenizer.apply_chat_template(messages, chat_template=self.template, tokenize=False,
                                                       add_generation_prompt=True, reasoning_effort='low')
            return text + FINAL + PREFIX if fast else text
        text = self.tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True, enable_thinking=False)
        return text + PREFIX if fast else text

    def prepare(self, messages):
        original_text, fast_text = self.render(messages, fast=False), self.render(messages, fast=True)
        encode = lambda text: self.tokenizer.encode(text, add_special_tokens=False)
        original, fast = encode(original_text), encode(fast_text)
        for label, token in zip('AB', self.label_ids):
            complete = encode(fast_text + label + CLOSE)
            if complete[:len(fast) + 1] != fast + [token]:
                raise ValueError("The candidate token boundary changed in this request.")
        if max(len(original), len(fast)) >= self.context_limit:
            raise ValueError("Input reaches the model context limit; inputs are never truncated.")
        return PreparedInputs(original, fast)

    def prefill(self, ids):
        t = self.torch.tensor([ids], device=self.weight.device, dtype=self.torch.long)
        if self.kind == 'qwen':
            out = self.model.model(input_ids=t, attention_mask=self.torch.ones_like(t), use_cache=True, return_dict=True)
            hidden = out.last_hidden_state[:, -1:].clone()
        else:
            out = self.model.model(t, use_cache=True)
            hidden = out.last_hidden_state[:, -1:]
        return {'h': hidden, 'cache': out.past_key_values, 'n': len(ids)}

    def advance(self, state, token):
        t = self.torch.tensor([[token]], device=self.weight.device, dtype=self.torch.long)
        if self.kind == 'qwen':
            out = self.model.model(input_ids=t,
                attention_mask=self.torch.ones((1, state['n'] + 1), device=t.device, dtype=self.torch.long),
                past_key_values=state['cache'], use_cache=True, return_dict=True)
            hidden = out.last_hidden_state[:, -1:].clone()
        else:
            out = self.model.model(t, past_key_values=state['cache'], use_cache=True)
            hidden = out.last_hidden_state[:, -1:]
        state.update(h=hidden, cache=out.past_key_values, n=state['n'] + 1)

    def candidate_logits(self, hidden):
        return self.torch.nn.functional.linear(hidden.float(), self.rows32, self.bias32)[0, 0].tolist()

    def generate(self, ids, max_new_tokens, max_generation_ms):
        started = perf_counter_ns()
        state = self.prefill(ids)
        tokens, stop = [], 'token_limit'
        for _ in range(max_new_tokens):
            if (perf_counter_ns() - started) / 1e6 >= max_generation_ms:
                stop = 'time_limit'
                break
            token = int(self.torch.nn.functional.linear(state['h'], self.weight, self.bias)[0, 0].argmax())
            tokens.append(token)
            if token in self.stops:
                stop = 'tool_call' if self.kind == 'gpt' and token == self.call else 'eos'
                break
            if state['n'] + 1 >= self.context_limit:
                stop = 'context_limit'
                break
            self.advance(state, token)
        raw = self.tokenizer.decode(tokens, skip_special_tokens=self.kind == 'qwen', clean_up_tokenization_spaces=False)
        if self.kind == 'gpt':
            final = raw.rsplit(FINAL, 1)[-1] if FINAL in raw else ''
            raw = final.split('<|end|>', 1)[0].split('<|return|>', 1)[0].split('<|endoftext|>', 1)[0]
        return Generation(raw, stop)
