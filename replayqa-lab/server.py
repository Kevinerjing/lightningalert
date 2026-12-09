import argparse
import hmac
import json
import secrets
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import urlsplit

DEVICES = ("Recorder-01", "Recorder-02", "Recorder-03")
FILES = {"/": "devices.html", "/control": "control.html", "/style.css": "style.css", "/devices.js": "devices.js", "/control.js": "control.js"}
ROOT = Path(__file__).parent


class Lab:
    def __init__(self):
        self.lock = Lock()
        self.token = secrets.token_urlsafe(24)
        self.thresholds = dict.fromkeys(DEVICES, 30)
        self.reordered = False
        self.fake_save = False
        self.events = []
        self.sequence = 0

    def record(self, event, **details):
        self.sequence += 1
        self.events.append(dict(id=self.sequence, time=datetime.now(timezone.utc).isoformat(timespec="milliseconds"), event=event, **details))
        self.events = self.events[-200:]

    def devices(self):
        order = (DEVICES[2], DEVICES[0], DEVICES[1]) if self.reordered else DEVICES
        return [dict(device=device, threshold=self.thresholds[device]) for device in order]

    def snapshot(self):
        return dict(devices=self.devices(), reordered=self.reordered, fakeSave=self.fake_save, events=self.events)


class Handler(BaseHTTPRequestHandler):
    def respond(self, status, body, content_type):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def json(self, status, payload):
        self.respond(status, json.dumps(payload).encode(), "application/json; charset=utf-8")

    def authorized(self):
        supplied = self.headers.get("Authorization", "").encode()
        expected = f"Bearer {self.server.lab.token}".encode()
        return hmac.compare_digest(supplied, expected)

    def do_GET(self):
        path = urlsplit(self.path).path
        lab = self.server.lab
        if path in FILES:
            file = ROOT / FILES[path]
            content_type = {".html": "text/html", ".css": "text/css", ".js": "text/javascript"}[file.suffix]
            self.respond(200, file.read_bytes(), content_type + "; charset=utf-8")
            return
        if path == "/api/control" and not self.authorized():
            self.json(401, {"error": "Invalid control key."})
            return
        with lab.lock:
            if path == "/api/control":
                self.json(200, lab.snapshot())
            elif path == "/api/devices":
                self.json(200, lab.devices())
            elif path.startswith("/api/devices/") and (device := path.rsplit("/", 1)[1]) in DEVICES:
                value = lab.thresholds[device]
                lab.record("device.opened", device=device, stored=value)
                self.json(200, {"device": device, "threshold": value})
            else:
                self.json(404, {"error": "Page not found."})

    def do_POST(self):
        path = urlsplit(self.path).path
        lab = self.server.lab
        if path not in ("/api/save", "/api/control"):
            self.json(404, {"error": "Page not found."})
            return
        if path == "/api/control" and not self.authorized():
            self.json(401, {"error": "Invalid control key."})
            return
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 4096 or self.headers.get_content_type() != "application/json":
                raise ValueError()
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError()
        except (ValueError, UnicodeError):
            self.json(400, {"error": "Invalid JSON request."})
            return

        with lab.lock:
            if path == "/api/save":
                device, value = data.get("device"), data.get("threshold")
                if device not in DEVICES or type(value) is not int or not 0 <= value <= 100:
                    self.json(400, {"error": "Choose a device and enter a whole number from 0 to 100."})
                    return
                before = lab.thresholds[device]
                if not lab.fake_save:
                    lab.thresholds[device] = value
                lab.record("save.discarded" if lab.fake_save else "save.persisted",
                           device=device, requested=value, before=before, stored=lab.thresholds[device])
                self.json(200, {"message": "Saved", "threshold": value})
                return

            action = data.get("action")
            if action == "reset":
                lab.thresholds = dict.fromkeys(DEVICES, 30)
                lab.reordered = lab.fake_save = False
                lab.record("lab.reset", stored=30)
            elif action == "clear":
                lab.events.clear()
            elif action in ("reordered", "fakeSave") and type(data.get("value")) is bool:
                value = data["value"]
                if action == "reordered":
                    lab.reordered = value
                else:
                    lab.fake_save = value
                lab.record("control.changed", setting=action, enabled=value)
            else:
                self.json(400, {"error": "Unknown control action."})
                return
            self.json(200, lab.snapshot())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run the Recorder QA Lab (Python 3.9+).")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", default=8765, type=int)
    args = parser.parse_args()
    with ThreadingHTTPServer((args.host, args.port), Handler) as server:
        server.lab = Lab()
        origin = f"http://127.0.0.1:{server.server_port}"
        print(f"Recording page: {origin}/", flush=True)
        print(f"Control panel:  {origin}/control#{server.lab.token}", flush=True)
        server.serve_forever()
