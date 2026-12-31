"""Offline HTTP regression tests. No downloads, database or running model."""
import unittest
from collections import OrderedDict
from unittest.mock import Mock, patch

import numpy as np
from httpx import ASGITransport, AsyncClient

from app.discovery import routes
from app.main import app


SPACE = dict(id="A", title="Vũ trụ", genre="Khoa học", description="Lỗ đen và thiên hà.")
FOREST = dict(id="B", title="Đất rừng", genre="Truyện", description="Chuyến đi giữa rừng tràm.")


class DiscoveryTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.enterContext(patch.object(routes, "_model", None))
        self.enterContext(patch.object(routes, "_cache", OrderedDict()))
        self.http = await self.enterAsyncContext(AsyncClient(
            transport=ASGITransport(app=app), base_url="http://testserver/internal/discovery/"
        ))

    async def post(self, path, **body):
        response = await self.http.post(path, json=body)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    async def search(self, query, candidates=(FOREST, SPACE)):
        return await self.post("search", query=query, candidates=candidates)

    async def test_vietnamese_accents_and_case(self):
        for query in ["  DAT RUNG ", "Đất rừng"]:
            self.assertEqual(await self.search(query), {"method": "lexical", "bookIds": ["B"]})

    async def test_stop_words_do_not_match_entire_catalog(self):
        self.assertEqual((await self.search("Tôi muốn tìm sách"))["bookIds"], [])

    async def test_empty_candidates(self):
        self.assertEqual((await self.search("thiên hà", []))["bookIds"], [])

    async def test_equal_scores_use_stable_id_order(self):
        other = dict(SPACE, id="C")
        result = await self.search("lỗ đen", [other, SPACE])
        self.assertEqual(result["bookIds"], ["A", "C"])

    async def test_query_length_limits(self):
        for query in ["", "x" * 301]:
            response = await self.http.post("search", json={"query": query, "candidates": [SPACE]})
            self.assertEqual(response.status_code, 422)
        await self.search("x" * 300)

    async def test_model_failure_preserves_keyword_search(self):
        routes._model = Mock()
        routes._model.embed.side_effect = RuntimeError("offline")
        with self.assertLogs(routes.LOGGER, level="ERROR"):
            result = await self.search("thiên hà")
        self.assertEqual(result, {"method": "lexical", "bookIds": ["A"]})

    async def test_semantic_match_without_word_overlap(self):
        routes._model = Mock()
        routes._model.embed.return_value = np.array([[3., 0.], [0., 5.], [1., 0.]])
        result = await self.search("galaxy")
        self.assertEqual(result, {"method": "embedding", "bookIds": ["A"]})

    async def test_blank_source_never_invents_summary(self):
        result = await self.post("summary", book=dict(SPACE, description="  "))
        self.assertEqual(result["summary"], "")

    async def test_short_source_keeps_vietnamese_text(self):
        result = await self.post("summary", book=FOREST)
        self.assertEqual(result["summary"], FOREST["description"])

    async def test_long_summary_only_extracts_sentences_in_source_order(self):
        sentences = [f"Chương {i} kể về một hành trình khám phá miền đất xa lạ." for i in range(10)]
        result = await self.post("summary", book=dict(FOREST, description=" ".join(sentences)))
        summary = result["summary"]
        self.assertTrue(summary)
        self.assertLess(len(summary), len(" ".join(sentences)))
        self.assertEqual(summary, " ".join(s for s in sentences if s in summary))

    async def test_recommendations_without_history(self):
        result = await self.post("recommendations", seeds=[], candidates=[SPACE])
        self.assertEqual(result["bookIds"], [])

    async def test_genre_match_excludes_unrelated_title(self):
        seed = dict(id="C", title="Sao Hỏa", genre="Khoa học", description="Hành tinh đỏ.")
        result = await self.post("recommendations", seeds=[seed], candidates=[FOREST, SPACE])
        self.assertEqual(result["bookIds"], ["A"])

    async def test_history_bound(self):
        result = await self.http.post("recommendations", json={"seeds": [SPACE] * 11, "candidates": [FOREST]})
        self.assertEqual(result.status_code, 422)

    async def test_embedding_includes_author_and_limits_results(self):
        books = [dict(SPACE, id=str(i), author="Trần Huy") for i in range(7)]
        result = await self.search("Trần Huy", books)
        self.assertEqual(result["bookIds"], ["0","1","2","3","4"])

    async def test_embedding_endpoint_returns_ordered_vectors(self):
        routes._model = Mock()
        routes._model.embed.return_value = np.array([[3., 0.], [0., 5.]])
        result = await self.post("embed", texts=["sách", "truyện"])
        self.assertEqual(result["vectors"], [[1.,0.],[0.,1.]])
        self.assertEqual(result["model"], routes.MODEL_NAME)

    async def test_editor_suggestions_are_bounded_and_versioned(self):
        text = "Tôi thíc đọc sách về thiên nhiên. Cuốn sách giúp tôi hiểu hơn về rừng."
        for task, limit in (("SPELLING", 1), ("TITLE", 3), ("EXCERPT", 1), ("HASHTAGS", 5)):
            result = await self.post("assistant", task=task, text=text, version=2)
            self.assertEqual(result["version"], 2)
            self.assertTrue(1 <= len(result["suggestions"]) <= limit)
            if task == "SPELLING":
                self.assertIn("thích", result["suggestions"][0])
            if task == "TITLE":
                self.assertTrue(any("thiên nhiên" in title for title in result["suggestions"]))
                self.assertNotIn("thíc ", " ".join(result["suggestions"]))
            if task == "HASHTAGS":
                self.assertIn("thiên_nhiên", result["suggestions"])
                self.assertNotIn("thíc", result["suggestions"])
                self.assertNotIn("rừng_và", result["suggestions"])
            if task == "EXCERPT":
                self.assertLessEqual(len(result["suggestions"][0]), 300)
