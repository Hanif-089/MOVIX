import json
from http.server import BaseHTTPRequestHandler, HTTPServer

from fastembed import TextEmbedding


MODEL_NAME = "BAAI/bge-small-en-v1.5"
HOST = "127.0.0.1"
PORT = 8001


class EmbeddingHandler(BaseHTTPRequestHandler):
    def send_json(self, status, payload):
        body = json.dumps(payload, allow_nan=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            self.send_json(200, {"ready": True})
        else:
            self.send_json(404, {"error": "Route not found"})

    def do_POST(self):
        if self.path != "/embed":
            self.send_json(404, {"error": "Route not found"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 64_000:
                raise ValueError("Invalid body size")
            body = json.loads(self.rfile.read(length))
            text = body.get("text") if isinstance(body, dict) else None
            if not isinstance(text, str) or not text.strip():
                raise ValueError("Text is required")
        except (ValueError, UnicodeError):
            self.send_json(400, {"error": "Provide a non-empty text field"})
            return

        try:
            vector = next(self.server.model.embed([text.strip()])).tolist()
        except Exception:
            self.log_error("Embedding generation failed")
            self.send_json(500, {"error": "Embedding generation failed"})
            return

        self.send_json(200, {"embedding": vector})


if __name__ == "__main__":
    with HTTPServer((HOST, PORT), EmbeddingHandler) as server:
        print(f"Loading {MODEL_NAME}. The first run downloads the model.", flush=True)
        server.model = TextEmbedding(model_name=MODEL_NAME, threads=2)
        print(f"Local embedding service ready on http://{HOST}:{PORT}", flush=True)
        server.serve_forever()
