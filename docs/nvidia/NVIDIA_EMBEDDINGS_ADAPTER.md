# NVIDIA NIM embeddings — adapter contract

## API contract checked

The hosted NVIDIA NIM API documents text embeddings at:

- Endpoint: `POST https://integrate.api.nvidia.com/v1/embeddings`
- Authentication: bearer token.
- Request fields used by NOVEXA: `model`, `input`, `encoding_format: "float"`, `truncate: "NONE"`.
- Some embedding models require `input_type` with `query` or `passage`. The adapter accepts this explicitly; the caller must follow the selected model's reference.

Official API references:
- BAAI BGE-M3: https://docs.api.nvidia.com/nim/reference/baai-bge-m3-invoke
- NVIDIA NV-EmbedQA E5 V5: https://docs.api.nvidia.com/nim/reference/nvidia-nv-embedqa-e5-v5-infer
- NVIDIA Nemotron 3.5 Embed 8B: https://docs.api.nvidia.com/nim/reference/nvidia-nemotron-3_5-embed-8b-infer

## NOVEXA configuration

Set the following server-side environment variables:

- `NVIDIA_ENABLED=true`
- `NVIDIA_API_KEY` — private server secret.
- `NVIDIA_NIM_EMBEDDING_MODEL` — exact model ID selected after checking its current NVIDIA model reference.
- `NVIDIA_NIM_BASE_URL` — defaults to the NVIDIA hosted API base URL.

The adapter deliberately does not choose a model automatically. Model IDs, token limits, input modalities, vector dimensions and commercial terms vary and must be confirmed for the selected deployment.

## Runtime guarantees

- Server-only module; no browser exposure.
- Provider remains disabled unless explicitly enabled.
- Input is limited to 16 strings, 20,000 characters per string and 80,000 aggregate characters.
- Request timeout is 30 seconds; redirects are refused; cache is disabled.
- Response body is capped at 1 MiB.
- Every vector value must be finite; vector count, index ordering and dimensions are checked.
- The adapter returns vectors to its caller but does not store them, create embeddings for learner content automatically, or expose a public route.

## Not included

No database/vector-store schema, indexing worker, semantic search route, learner-data transfer workflow, model download, GPU deployment, or cost/quota system is introduced here. Those require separate design and approval.
