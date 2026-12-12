#!/usr/bin/env python3
"""
Lightweight stdlib-only relay for @cindy_support_v3_bot -> Cindy Support channel (@cindy_support_v3).
Reads CINDY_SUPPORT_BOT_TOKEN and CINDY_SUPPORT_CHANNEL_ID from environment or local .env file.
"""

from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


def load_dotenv(env_path: Path) -> None:
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


def tg_call(token: str, method: str, payload: dict | None = None, timeout: int = 35) -> dict:
    url = f"https://api.telegram.org/bot{token}/{method}"
    data = json.dumps(payload or {}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def format_user_label(user: dict) -> str:
    uid = user.get("id", "unknown")
    uname = user.get("username")
    first = user.get("first_name") or ""
    last = user.get("last_name") or ""
    full = f"{first} {last}".strip() or "User"
    if uname:
        return f"{full} (@{uname}, id:{uid})"
    return f"{full} (id:{uid})"


def main() -> int:
    repo_root = Path(__file__).resolve().parent.parent
    load_dotenv(repo_root / ".env")

    token = os.environ.get("CINDY_SUPPORT_BOT_TOKEN", "").strip()
    channel_id = os.environ.get("CINDY_SUPPORT_CHANNEL_ID", "@cindy_support_v3").strip()

    if not token or token == "replace_with_botfather_token":
        print("Error: CINDY_SUPPORT_BOT_TOKEN is not set (use .env or environment variable).", file=sys.stderr)
        return 1

    me = tg_call(token, "getMe", timeout=15)
    bot_username = me.get("result", {}).get("username", "unknown")
    print(f"Relay started for @{bot_username} -> {channel_id}")

    offset = 0
    while True:
        try:
            updates = tg_call(
                token,
                "getUpdates",
                {"offset": offset, "timeout": 25, "allowed_updates": ["message"]},
                timeout=35,
            )
            for item in updates.get("result", []):
                offset = max(offset, int(item["update_id"]) + 1)
                msg = item.get("message")
                if not msg or msg.get("chat", {}).get("type") != "private":
                    continue
                chat_id = msg["chat"]["id"]
                text = (msg.get("text") or msg.get("caption") or "").strip()
                if text.startswith("/start"):
                    tg_call(
                        token,
                        "sendMessage",
                        {
                            "chat_id": chat_id,
                            "text": (
                                "Поддержка CINDY / COACH V3.1.\n\n"
                                "Отправьте сюда вопрос, идею или скопированный отчёт об ошибке "
                                "из приложения — сообщение сразу попадёт в команду поддержки.\n\n"
                                f"Канал поддержки: https://t.me/{channel_id.lstrip('@')}"
                            ),
                        },
                    )
                    continue
                if not text:
                    tg_call(
                        token,
                        "sendMessage",
                        {
                            "chat_id": chat_id,
                            "text": "Пожалуйста, опишите обращение текстом (или вставьте отчёт из приложения).",
                        },
                    )
                    continue

                sender = format_user_label(msg.get("from") or {})
                forwarded = f"Новое обращение в Cindy Support\nОт: {sender}\n\n{text[:3500]}"
                tg_call(token, "sendMessage", {"chat_id": channel_id, "text": forwarded})
                tg_call(
                    token,
                    "sendMessage",
                    {
                        "chat_id": chat_id,
                        "text": "Принято. Обращение передано в Cindy Support.",
                    },
                )
        except urllib.error.URLError as exc:
            print(f"Network error: {exc}", file=sys.stderr)
            time.sleep(3)
        except KeyboardInterrupt:
            print("\nRelay stopped.")
            return 0
        except Exception as exc:
            print(f"Unexpected error: {exc}", file=sys.stderr)
            time.sleep(3)


if __name__ == "__main__":
    raise SystemExit(main())
