# NVIDIA multimodal API contracts — NOVEXA

This document separates NVIDIA capabilities by their actual API contracts. A model or NIM microservice is not considered integrated merely because its name appears in the catalogue.

## 1. Vision-language models

NVIDIA NIM LLM/VLM supports OpenAI-compatible chat completions with mixed content arrays for models that support the relevant media type. Image input uses an `image_url` content part. Support depends on the selected model and inference backend; a text-only model cannot process images.

Reference:
- https://docs.nvidia.com/nim/large-language-models/advanced-use-cases/multimodal-input
- https://docs.nvidia.com/nim/large-language-models/latest/api-reference.html

NOVEXA gates:
- approved VLM model and exact image limits;
- MIME type and file signature validation;
- image dimension, pixel-count and payload-size caps;
- no public URL fetches from arbitrary user-provided URLs;
- temporary processing and deletion policy;
- separate image quota and cost accounting;
- evaluation for diagrams, charts, handwriting and French school documents.

## 2. OCR and document extraction

NVIDIA NeMo Retriever OCR exposes a dedicated `POST /v1/ocr` endpoint. It is a distinct microservice, not simply the chat endpoint with an image attached.

References:
- https://docs.nvidia.com/nim/ingestion/image-ocr/latest/api-reference.html
- https://docs.nvidia.com/nim/ingestion/image-ocr/latest/use-the-api.html
- https://docs.nvidia.com/nim/ingestion/image-ocr/latest/overview.html

NOVEXA gates:
- confirm supported input formats, request schema and per-file limits from the exact OCR release;
- parse PDFs page by page only through a separately tested document pipeline;
- preserve page order and source coordinates where returned;
- label OCR text as extracted content, not verified truth;
- keep the original private document separate from extracted text;
- provide deletion and retention controls;
- never feed OCR output into an answer without source/page references and quality checks.

## 3. Video understanding and embeddings

NVIDIA documents video input for supported NIM LLM/VLM models using a `video_url` content part, with video decoding dependencies required in the vLLM container. Support is model/backend-specific.

NVIDIA Cosmos Embed1 is a separate embedding microservice. Its `POST /v1/embeddings` contract supports text or video input and uses `request_type` values such as `query`, `bulk_text` and `bulk_video`; the documented model ID is `nvidia/cosmos-embed1`.

References:
- https://docs.nvidia.com/nim/large-language-models/advanced-use-cases/multimodal-input
- https://docs.nvidia.com/nim/cosmos-embed1/api-reference

NOVEXA gates:
- distinguish video summarization from video embedding/search;
- enforce duration, resolution, frame sampling and file-size limits;
- obtain timestamps and frame references where available;
- track video seconds and processed frames as separate usage units;
- do not assume video embedding vectors can replace a VLM answer;
- test educational videos, diagrams, subtitles and multilingual speech separately.

## 4. Speech recognition and speech generation

NVIDIA Speech NIM is a family of separate GPU-accelerated microservices. ASR, TTS and translation have different endpoints and operational requirements. ASR can expose offline HTTP, gRPC streaming and WebSocket real-time interfaces depending on the selected model. TTS has separate synthesis APIs.

References:
- https://docs.nvidia.com/nim/speech/latest/
- https://docs.nvidia.com/nim/speech/latest/reference/api-references/asr/index.html
- https://docs.nvidia.com/nim/speech/26.11.0/reference/api-references/asr/http-asr.html
- https://docs.nvidia.com/nim/speech/26.11.0/reference/api-references/tts/http-tts.html
- https://docs.nvidia.com/nim/speech/latest/reference/api-references/asr/nemotron-transcribe.html

NOVEXA gates:
- choose ASR, TTS and translation independently;
- verify language codes, accents, diarization and supported file formats;
- account by audio duration/characters or the provider's documented unit, not by text tokens alone;
- separate offline transcription from real-time streaming;
- require clear user controls before microphone capture or voice output;
- do not use voice cloning or reference-audio features for minors;
- set short retention, access controls and deletion for audio files and transcripts.

## 5. Usage and cost dimensions

The existing quota service counts text tokens. Multimodal services must not be forced into that unit.

Before enabling each capability, extend the ledger to record the provider's real usage dimension:
- text generation: input/output tokens;
- embeddings: input tokens or provider-reported units;
- OCR: pages/images or provider-reported units;
- ASR/TTS: audio seconds, characters or provider-reported units;
- video: seconds, frames or model-specific units.

Each usage dimension needs its own verified price source, effective date, quota policy and cost reconciliation. No cross-unit conversion should be invented.

## 6. Deployment boundary

The current NOVEXA chat client targets NVIDIA's hosted API. Many API references linked above describe self-hosted NIM containers with their own base URLs, ports, health endpoints, GPU profiles and license requirements. Do not assume a self-hosted endpoint is available on the hosted API hostname.

No multimodal route is enabled by this document. Every service requires its own approved model record, deployment mode, request validator, privacy review, quota dimension, pricing record, tests and operational monitoring.
