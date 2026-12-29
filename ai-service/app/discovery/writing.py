"""Local, source-grounded selection of complete sentences for the catalog."""
import logging
import os
import re
from threading import Lock, Thread

MODEL = "Qwen/Qwen2.5-0.5B-Instruct-GGUF"
REVISION = "9217f5db79a29953eb74d5343926648285ec7e67"
FILE = "qwen2.5-0.5b-instruct-q4_k_m.gguf"
_writer = None
_lock = Lock()


def warm_writer():
    def load():
        global _writer
        try:
            from huggingface_hub import hf_hub_download
            from llama_cpp import Llama

            path = hf_hub_download(MODEL, FILE, revision=REVISION, cache_dir=os.getenv("FASTEMBED_CACHE_PATH"))
            _writer = Llama(model_path=path, n_ctx=2048, n_threads=4, verbose=False)
            logging.info("Summary model ready")
        except Exception:
            logging.exception("Summary model unavailable")

    Thread(target=load, daemon=True, name="summary-warmup").start()


def summarize_source(description: str) -> str | None:
    sentences = re.split(r"(?<=[.!?…])\s+", description)
    if _writer is None or len(sentences) < 3 or len(description) > 2400 or not _lock.acquire(blocking=False):
        return None
    try:
        # Constrain the response to source sentence numbers, never generated claims.
        from llama_cpp import LlamaGrammar

        choices = " | ".join(f'"{i}"' for i in range(1, len(sentences) + 1))
        grammar = LlamaGrammar.from_string(
            'root ::= n "," n "," n ("," n)? ("," n)?\nn ::= ' + choices, verbose=False
        )
        data = "\n".join(f"{i}. {text}" for i, text in enumerate(sentences, 1))
        result = _writer.create_chat_completion(
            messages=[
                {"role": "system", "content": "Chọn 3 câu quan trọng nhất để tóm tắt sách. Chỉ trả về số thứ tự của các câu, ví dụ 1,3,5."},
                {"role": "user", "content": data},
            ],
            grammar=grammar, temperature=0, max_tokens=16,
        )
        indices = sorted({int(n) - 1 for n in result["choices"][0]["message"]["content"].split(",")})
        if 3 <= len(indices) <= 5 and all(0 <= n < len(sentences) for n in indices):
            return " ".join(sentences[n] for n in indices)
        return None
    except Exception:
        logging.exception("Summary generation failed")
        return None
    finally:
        _lock.release()
