"""Local ranking and source-grounded extraction for the library catalog."""
import logging
import os
import re
import unicodedata
from collections import Counter, OrderedDict
from threading import Lock, Thread
from typing import Literal

import numpy as np
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/internal/discovery")
LOGGER = logging.getLogger(__name__)
MODEL_NAME = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
CACHE_LIMIT = 4096
_model = None
_cache: OrderedDict[str, np.ndarray] = OrderedDict()
_lock = Lock()
Method = Literal["embedding", "lexical"]

STOP_WORDS = set("toi ban muon tim can sach cuon hay ve va cua mot nhung cac cho trong voi theo la co nao giup nhu nao".split())


class Book(BaseModel):
    id: str
    title: str
    author: str = ""
    genre: str
    description: str

    def text(self) -> str:
        return f"{self.title}. {self.author}. {self.genre}. {' '.join(self.description.split())[:1600]}"


class SearchInput(BaseModel):
    query: str = Field(min_length=1, max_length=300)
    candidates: list[Book]


class SummaryInput(BaseModel):
    book: Book


class RecommendationsInput(BaseModel):
    seeds: list[Book] = Field(max_length=10)
    candidates: list[Book]


class Ranking(BaseModel):
    bookIds: list[str]
    method: Method


class Summary(BaseModel):
    summary: str
    method: str = "extractive"


def warm_model() -> None:
    def load() -> None:
        global _model
        try:
            from fastembed import TextEmbedding

            model = TextEmbedding(
                model_name=MODEL_NAME,
                cache_dir=os.getenv("FASTEMBED_CACHE_PATH"),
                threads=2,
            )
            next(model.embed(["Thư viện sách"]))
            _model = model
            LOGGER.info("Library embedding model ready")
        except Exception:
            LOGGER.exception("Embedding model unavailable; using lexical ranking")

    Thread(target=load, name="embedding-warmup", daemon=True).start()


def words(text: str) -> list[str]:
    normalized = unicodedata.normalize("NFD", text.lower()).replace("đ", "d")
    normalized = "".join(char for char in normalized if unicodedata.category(char) != "Mn")
    return [word for word in re.findall(r"[^\W_]+", normalized) if word not in STOP_WORDS]


def term_features(text: str) -> set[str]:
    tokens = words(text)
    return set(tokens) | {f"{a} {b}" for a, b in zip(tokens, tokens[1:])}


def vectors(texts: list[str]) -> np.ndarray | None:
    model = _model
    if model is None:
        return None

    with _lock:
        cached = {text: _cache[text] for text in texts if text in _cache}
        missing = list(dict.fromkeys(text for text in texts if text not in cached))
        try:
            if missing:
                for text, vector in zip(missing, model.embed(missing, batch_size=32), strict=True):
                    norm = np.linalg.norm(vector)
                    cached[text] = vector / norm if norm else vector
        except Exception:
            LOGGER.exception("Embedding inference failed; using lexical ranking")
            return None
        for text, vector in cached.items():
            _cache[text] = vector
            _cache.move_to_end(text)
        while len(_cache) > CACHE_LIMIT:
            _cache.popitem(last=False)
        return np.stack([cached[text] for text in texts])


class EmbedInput(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=128)


@router.post("/embed")
def embed(payload: EmbedInput):
    if any(not text.strip() or len(text) > 2500 for text in payload.texts):
        raise HTTPException(422, "Invalid embedding input")
    encoded = vectors(payload.texts)
    if encoded is None or not np.isfinite(encoded).all():
        raise HTTPException(503, "Embedding unavailable")
    return {"model": MODEL_NAME, "vectors": encoded.tolist()}


@router.post("/search")
def search(payload: SearchInput) -> Ranking:
    if not payload.candidates:
        return Ranking(bookIds=[], method="embedding" if _model is not None else "lexical")
    query_terms = term_features(payload.query)
    if not query_terms:
        return Ranking(bookIds=[], method="embedding" if _model is not None else "lexical")

    texts = [book.text() for book in payload.candidates]
    encoded = vectors([payload.query, *texts])
    semantic = encoded[1:] @ encoded[0] if encoded is not None else [0.0] * len(texts)
    scored = []
    for book, text, similarity in zip(payload.candidates, texts, semantic, strict=True):
        overlap = len(query_terms & term_features(text))
        if overlap or similarity >= 0.30:
            score = float(similarity) + 0.4 * overlap / len(query_terms)
            scored.append((score, book.id))
    scored.sort(key=lambda item: (-item[0], item[1]))
    return Ranking(bookIds=[book_id for _, book_id in scored[:5]], method="embedding" if encoded is not None else "lexical")


@router.post("/summary")
def summarize(payload: SummaryInput) -> Summary:
    description = " ".join(payload.book.description.split())
    if not description:
        return Summary(summary="")
    from .writing import summarize_source
    generated = summarize_source(description)
    if generated:
        return Summary(summary=generated, method="llm")
    sentences = re.split(r"(?<=[.!?…])\s+", description)
    if len(description) <= 310:
        return Summary(summary=description)

    # Rank source sentences by content terms and preserve their original reading order.
    frequencies = Counter(words(description))
    ranked = sorted(
        range(len(sentences)),
        key=lambda i: (
            -sum(frequencies[word] for word in set(words(sentences[i]))) / max(1, len(words(sentences[i]))) ** 0.5,
            i,
        ),
    )
    chosen = []
    budget = 430
    for index in ranked:
        length = len(sentences[index])
        if length <= budget:
            chosen.append(index)
            budget -= length + 1
        if len(chosen) == 2:
            break
    if not chosen:
        return Summary(summary=description[:425].rsplit(" ", 1)[0].rstrip(" ,;:") + "…")
    return Summary(summary=" ".join(sentences[index] for index in sorted(chosen)))


@router.post("/recommendations")
def recommendations(payload: RecommendationsInput) -> Ranking:
    if not payload.seeds or not payload.candidates:
        return Ranking(bookIds=[], method="embedding" if _model is not None else "lexical")
    texts = [book.text() for book in payload.candidates]
    seeds = [book.text() for book in payload.seeds]
    encoded = vectors([*seeds, *texts])
    semantic = (
        (encoded[len(seeds):] @ encoded[:len(seeds)].T).max(axis=1)
        if encoded is not None else [0.0] * len(texts)
    )
    genres = {tuple(words(book.genre)) for book in payload.seeds}
    history_terms = set().union(*(term_features(seed) for seed in seeds))
    scored = []
    for book, text, similarity in zip(payload.candidates, texts, semantic, strict=True):
        terms = term_features(text)
        overlap = len(terms & history_terms) / max(1, len(terms))
        same_genre = tuple(words(book.genre)) in genres
        if same_genre or overlap >= 0.12 or similarity >= 0.38:
            score = float(similarity) + 0.30 * same_genre + 0.35 * overlap
            scored.append((score, book.id))
    scored.sort(key=lambda item: (-item[0], item[1]))
    return Ranking(bookIds=[book_id for _, book_id in scored[:5]], method="embedding" if encoded is not None else "lexical")

class EditorInput(BaseModel):
    task: Literal["TITLE", "SPELLING", "EXCERPT", "HASHTAGS"]
    text: str = Field(min_length=1, max_length=20000)
    version: int = Field(ge=0)


@router.post("/assistant")
def assistant(payload: EditorInput):
    from .writing import edit_text

    text = payload.text.strip()
    if not text:
        raise HTTPException(422, "Empty draft")
    suggestions = edit_text(payload.task, text)
    return {"version": payload.version, "suggestions": suggestions}

