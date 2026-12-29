import unittest

from httpx import ASGITransport, AsyncClient

from app.main import app


class HealthTests(unittest.IsolatedAsyncioTestCase):
    async def test_internal_health_without_database_or_ai_configuration(self) -> None:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as client:
            response = await client.get("/internal/health")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json(), {"status": "ok"})
            self.assertEqual((await client.get("/api/ready")).status_code, 404)
