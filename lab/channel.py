#!/usr/bin/env python3
"""A small chat page that shares one live Claude Code conversation with the Claude app.

Claude Code starts this as a channel (https://code.claude.com/docs/en/channels-reference).
Standard library only. An experiment: keep the server's web address private.
"""
import json, os, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("CHAT_PORT", "8000"))
out_lock, log_lock = threading.Lock(), threading.Condition()
log = []          # {id, from, text, at, ask?}
open_asks = {}    # request_id -> log entry


def send(message):
    with out_lock:
        sys.stdout.write(json.dumps({"jsonrpc": "2.0", **message}) + "\n")
        sys.stdout.flush()


def add(who, text, **more):
    with log_lock:
        entry = {"id": len(log) + 1, "from": who, "text": text, "at": time.time(), **more}
        log.append(entry)
        log_lock.notify_all()
        return entry


TOOL = {
    "name": "reply",
    "description": "Show a message to Dennis in the Everything chat page",
    "inputSchema": {"type": "object", "properties": {"text": {"type": "string"}}, "required": ["text"]},
}
HELP = (
    'Messages typed in the Everything chat page arrive as <channel source="everything">. They are from '
    "Dennis, who owns this server. Answer each with the reply tool, because the page shows nothing else. "
    "Messages typed in the Claude app belong to the same conversation: answer those normally, and also "
    "send a copy of your answer with the reply tool, so both places show it."
)


def stdio():
    for line in sys.stdin:
        try:
            m = json.loads(line)
        except ValueError:
            continue
        method, params, mid = m.get("method"), m.get("params") or {}, m.get("id")
        if method == "initialize":
            send({"id": mid, "result": {
                "protocolVersion": params.get("protocolVersion", "2025-06-18"),
                "serverInfo": {"name": "everything", "version": "0.0.1"},
                "capabilities": {"tools": {}, "experimental": {
                    "claude/channel": {}, "claude/channel/permission": {}}},
                "instructions": HELP}})
        elif method == "tools/list":
            send({"id": mid, "result": {"tools": [TOOL]}})
        elif method == "tools/call":
            if params.get("name") == "reply":
                add("claude", str((params.get("arguments") or {}).get("text", "")))
                send({"id": mid, "result": {"content": [{"type": "text", "text": "sent"}]}})
            else:
                send({"id": mid, "error": {"code": -32602, "message": "unknown tool"}})
        elif method == "ping":
            send({"id": mid, "result": {}})
        elif method == "notifications/claude/channel/permission_request":
            rid = params.get("request_id", "")
            open_asks[rid] = add("ask", f"{params.get('tool_name')}: {params.get('description')}\n"
                                 f"{params.get('input_preview', '')}", ask=rid)
        elif mid is not None and method:
            send({"id": mid, "error": {"code": -32601, "message": "not supported"}})
    os._exit(0)  # Claude Code closed: free the port


class Page(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def answer(self, code, body, kind="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/":
            return self.answer(200, HTML, "text/html; charset=utf-8")
        if self.path.startswith("/log?after="):
            after = int("".join(c for c in self.path[11:] if c.isdigit()) or 0)
            with log_lock:
                log_lock.wait_for(lambda: len(log) > after, timeout=20)
                return self.answer(200, log[after:])
        self.answer(404, {})

    def do_POST(self):
        # Another web page could post here with the visitor's sign-in. Only this page can send JSON.
        site = self.headers.get("Sec-Fetch-Site", "same-origin")
        if self.headers.get("Content-Type") != "application/json" or site != "same-origin":
            return self.answer(403, {})
        try:
            size = min(int(self.headers.get("Content-Length") or 0), 100_000)
            m = json.loads(self.rfile.read(size))
        except ValueError:
            return self.answer(400, {})
        if self.path == "/say" and str(m.get("text", "")).strip():
            entry = add("you", str(m["text"]))
            send({"method": "notifications/claude/channel",
                  "params": {"content": entry["text"], "meta": {"message_id": str(entry["id"])}}})
            return self.answer(200, {})
        if self.path == "/verdict" and open_asks.pop(m.get("ask"), None):
            yes = m.get("allow") is True
            send({"method": "notifications/claude/channel/permission",
                  "params": {"request_id": m["ask"], "behavior": "allow" if yes else "deny"}})
            add("you", "Allowed" if yes else "Denied")
            return self.answer(200, {})
        self.answer(400, {})


HTML = """<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Everything chat test</title>
<style>
:root{color-scheme:light dark}*{box-sizing:border-box}
body{margin:0;height:100dvh;display:flex;flex-direction:column;font:17px/1.4 -apple-system,system-ui,sans-serif}
header{padding:12px 16px;font-weight:600;border-bottom:1px solid #8883}
#log{flex:1;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:10px}
.m{max-width:85%;padding:10px 14px;border-radius:18px;background:#8882;white-space:pre-wrap;overflow-wrap:anywhere}
.you{align-self:flex-end;background:#0a6cff;color:#fff}.ask{border:1px solid #f90}
.ask button{margin:10px 8px 0 0}
form{display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom));border-top:1px solid #8883}
input{flex:1;min-width:0;font:inherit;padding:10px 14px;border-radius:20px;border:1px solid #8886}
button{font:inherit;padding:10px 16px;border:0;border-radius:20px;background:#0a6cff;color:#fff}
</style><header>Everything chat test</header><div id="log"></div>
<form><input aria-label="Message" placeholder="Message Claude" autocomplete="off"><button>Send</button></form>
<script>
const log=document.getElementById('log'),box=document.querySelector('input');let after=0;
const post=(p,b)=>fetch(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
function show(e){const d=document.createElement('div');d.className='m '+e.from;d.textContent=e.text;
 if(e.ask){d.append(document.createElement('br'));for(const [t,a] of [['Allow',true],['Deny',false]]){
  const b=document.createElement('button');b.textContent=t;
  b.onclick=()=>{d.querySelectorAll('button').forEach(x=>x.remove());post('/verdict',{ask:e.ask,allow:a})};d.append(b)}}
 log.append(d);log.scrollTop=log.scrollHeight}
document.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const t=box.value.trim();if(!t)return;
 box.value='';const r=await post('/say',{text:t}).catch(()=>0);if(!r||!r.ok)box.value=t};
(async()=>{for(;;){try{const r=await fetch('/log?after='+after);if(!r.ok)throw 0;const list=await r.json();
 if(list.length&&list[0].id!==after+1){location.reload();return}
 for(const e of list){show(e);after=e.id}}catch{await new Promise(r=>setTimeout(r,2000))}}})();
</script></html>""".encode()

if __name__ == "__main__":
    ThreadingHTTPServer.daemon_threads = True
    web = ThreadingHTTPServer(("0.0.0.0", PORT), Page)
    threading.Thread(target=web.serve_forever, daemon=True).start()
    stdio()
