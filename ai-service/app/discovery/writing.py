"""Local, source-grounded selection of complete sentences for the catalog."""
from collections import Counter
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


def correct_spelling(text: str) -> str:
    corrections = {"thíc": "thích", "sáchh": "sách", "đọcc": "đọc",
                   "ko": "không", "đc": "được", "cảm nhạn": "cảm nhận"}

    def replace(match):
        original = match.group()
        fixed = corrections[original.lower()]
        if original.isupper():
            return fixed.upper()
        return fixed.capitalize() if original[0].isupper() else fixed

    text = re.sub(r"\b(?:" + "|".join(corrections) + r")\b", replace, text, flags=re.I)
    return re.sub(r"[ \t]+([,.!?;:])", r"\1", text)


def topic_tags(text: str) -> list[str]:
    common = set("những được một trong của về và bạn tôi sách cuốn này với cho rất các đọc khi cũng qua sau thích giúp đến nhiều không hơn hiểu thêm đang viết cảm nhận thấy mình câu chuyện".split())
    phrases = []
    for segment in re.split(r"[^\w ]+", text.lower()):
        group = []
        for word in [*segment.split(), ""]:
            if word in common or len(word) < 2 or len(word) > 30:
                if group:
                    phrases.append("_".join(group))
                    group = []
            elif len(group) == 2 or len("_".join([*group, word])) > 30:
                phrases.append("_".join(group))
                group = [word]
            else:
                group.append(word)
    return [phrase for phrase, _ in Counter(phrases).most_common(5)]


def edit_text(task: str, text: str) -> list[str]:
    """Use the local model for sentence selection and preserve the author's original draft."""
    corrected = correct_spelling(text)
    if task == "SPELLING":
        return [corrected]
    compact = " ".join(corrected.split())
    if task == "EXCERPT":
        source = summarize_source(compact) or compact
        if len(source) <= 300:
            return [source]
        return [source[:299].rsplit(" ", 1)[0] + "…"]
    topics = topic_tags(compact)
    if task == "HASHTAGS":
        return topics or ["đọcsách"]
    first = re.split(r"[.!?…]", compact, maxsplit=1)[0].strip()[:150] or compact[:150]
    subject = topics[0].replace("_", " ") if topics else "cuốn sách này"
    return list(dict.fromkeys([first, f"Đọc sách để hiểu thêm về {subject}", f"Góc nhìn của tôi về {subject}"]))
