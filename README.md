# 빠른 이진 판정: 논문 방법의 참고 구현

가중치를 고정한 Qwen3.5-2B·GPT-OSS 20B에서 A/B 로짓을 읽고, 라벨별 임계값을 통과하면 JSON을 즉시 반환합니다. 나머지는 같은 모델의 원래 프롬프트로 일반 생성합니다. A는 Yes, B는 No입니다.

[보고서](https://jjhang42.github.io/decision-language-model/assets/report.pdf) · [홈페이지](https://jjhang42.github.io/decision-language-model/) · [제출 판본](https://github.com/jjhang42/decision-language-model/releases/tag/v1.0.0)

## 실행

확인한 환경은 Windows, Python 3.12.14, CUDA 12.8, RTX 5080입니다. 모델 가중치는 포함하지 않으며, 처음 실행하면 `configs/models.json`에 고정한 Hugging Face revision에서 로드합니다.

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m examples.predict --model qwen --input examples/request.json
```

GPT-OSS는 같은 명령에서 `--model gpt`를 사용합니다. native MXFP4 실행에는 `kernels`와 Triton이 필요합니다. Linux의 Triton은 CUDA PyTorch 의존성을 사용합니다. 확인한 Windows Triton 버전은 requirements에 고정했습니다.

이미 받은 체크포인트를 지정할 수도 있습니다.

```powershell
python -m examples.predict --model qwen --checkpoint PATH_TO_CHECKPOINT --local-files-only --input examples/request.json
```

로컬 경로를 지정할 때는 해당 경로가 설정에 기재된 revision의 체크포인트인지 확인합니다. 로컬 파일의 revision을 자동으로 보증하지는 않습니다.

성공 시 출력은 `{"decision":"A"}` 또는 `{"decision":"B"}`입니다. 생성이 끝나지 않거나 판정을 읽을 수 없으면 `{"decision":null,"complete":false,"reason":"..."}`를 출력합니다. 원시 생성 텍스트나 내부 채널은 출력하지 않습니다.

## 입력과 Python API

`examples/request.json`에는 원래 일반 생성 지시가 포함된 system 메시지와 user 메시지가 있습니다. 예제의 system 메시지를 유지하고 user의 상황·질문을 수정해 사용할 수 있습니다. 원래 지시 문구가 없거나 중복된 요청은 입력 오류로 처리합니다. 입력을 자동으로 절단하지 않습니다.

```python
import json
from core import decide
from core.model import ModelBackend

backend = ModelBackend.load("qwen")  # 모델은 한 번 로드
with open("examples/request.json", encoding="utf-8") as file:
    request = json.load(file)
result = decide(backend, request["messages"])
print(result.response)
print(result.route, result.complete)
```

`DecisionResult`의 `decision`, `response`, `complete`, `route`, `reason`, `score`, `fast_label`은 실행 결과입니다. `response`가 논문의 단일 키 JSON 응답이며, 나머지 필드는 그 JSON에 섞지 않습니다. `score`는 A/B 두 후보 내 정규화 점수입니다.

## 핵심 코드

| 파일 | 역할 |
| --- | --- |
| `core/model.py` | 고정 revision 로드, 모델별 입력, 마지막 은닉 상태, FP32 두 행 투영, greedy 일반 생성 |
| `core/readout.py` | CPU FP64 softmax와 라벨별 임계값 판단 |
| `core/policy.py` | 캐시 폐기, 전환, 명시적 판정 판독, JSON과 미완료 처리 |
| `configs/models.json` | 모델 revision, 임계값과 종료 토큰 |

빠른 판독과 일반 생성은 서로 다른 입력을 사용합니다. 전환 시 빠른 판독 캐시를 폐기하고 원래 입력을 새로 처리합니다. 동점·비유한 로짓·임계값 미만은 일반 생성으로 전환하며, 임계값과 같은 점수는 즉시 반환합니다. 기본 생성 한도는 10,000토큰·600,000ms입니다.

논문의 개발 자료에서 고정한 임계값은 Qwen A/B `0.80/0.65`, GPT-OSS A/B `0.55/0.975`입니다. 다른 과제에서는 즉시 반환 범위와 품질을 별도로 확인해야 합니다.

## 검증과 공개 범위

```powershell
python -m unittest discover -s tests -v
```

17개 기능 검사를 통과했습니다. 공개본을 추출할 때 저장된 2,000요청의 라벨·점수·분기·완료 상태·JSON과 일반 생성 응답 743건의 판독을 대조했습니다. 두 모델에서 즉시 반환·전환 요청 각 한 건씩 실제 GPU로 실행해 저장된 원본과 결과 및 A/B 로짓이 일치함을 확인했습니다. 이 확인은 새로운 지연 벤치마크가 아닙니다.

이 묶음은 논문 방법의 참고 구현입니다. 문항 생성·임계값 탐색·반복 계측·통계·그래프 생성·모델 가중치·실험 원시 로그는 포함하지 않습니다. 전체 실험 재현 실행기는 포함하지 않습니다. 모듈 import만으로 모델을 다운로드하거나 GPU를 초기화하지 않습니다.
