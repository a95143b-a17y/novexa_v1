# NVIDIA NIM — model selection and tokenization contract

## Current official API observations

The NVIDIA NIM LLM/VLM 2.1.7 API reference documents these container endpoints:

- `POST /v1/chat/completions` for chat;
- `GET /v1/models` to discover the model name served by that container;
- `POST /tokenize` and `POST /detokenize` for model-specific tokenization;
- `POST /v1/messages/count_tokens` for token counting on the Anthropic-compatible messages API.

The NIM quickstart shows that chat responses can return `prompt_tokens`, `completion_tokens` and `total_tokens` in the `usage` object.

Official references:
- https://docs.nvidia.com/nim/large-language-models/latest/api-reference.html
- https://docs.nvidia.com/nim/large-language-models/get-started/quickstart
- https://docs.nvidia.com/nim/large-language-models/deployment/model-profiles-and-selection/

## Hosted API versus self-hosted NIM

NOVEXA's current chat client targets the hosted NVIDIA API base URL. The `/tokenize`, `/v1/models` and container management endpoints documented above are container endpoints. Their presence in self-hosted NIM documentation does not prove that the same paths are available on the hosted `integrate.api.nvidia.com` service.

Therefore:
- do not call `/tokenize` on the hosted base URL unless NVIDIA documents and enables it for the selected hosted model;
- do not infer a served model ID from a container example;
- do not use a generic characters-to-tokens ratio as if it were an exact tokenizer;
- use provider usage metadata for post-call reconciliation;
- for pre-call reservations, select and validate a supported tokenizer strategy for the exact model and deployment mode.

The model registry records `deployment_mode` and `tokenizer_strategy` to prevent mixing these cases.

## Model profile and hardware checks

For self-hosted deployments, NVIDIA documents automatic model-profile selection based on detected hardware, including GPU count and GPU architecture. The selected model profile, context length, precision, parallelism and GPU memory budget must be checked against the actual target machine before deployment. A model's name alone is not evidence that it fits the available hardware.

## NOVEXA approval checklist

A model can move from `candidate` to `approved` only after a reviewer records:

1. Exact provider model ID and NIM/API version.
2. Hosted or self-hosted deployment mode.
3. Official model card, API reference and license/usage terms.
4. Supported modalities and input/output limits.
5. Exact tokenizer ID and a verified pre-call token counting method.
6. Context window, maximum output and any request constraints.
7. French, English and Spanish quality tests, plus subject-specific evaluations.
8. Measured latency, throughput and GPU requirements for self-hosting.
9. Verified price source and effective date.
10. Privacy, retention, safety and data-processing review for learner data.

No model is selected by this document. The `NVIDIA_NIM_MODEL` environment variable remains unset until the approval checklist is complete.
