"""Verify the local SMTP sink before integration tests. Never send real mail."""
import json
import smtplib
import time
import uuid
from email.message import EmailMessage
from urllib.request import urlopen

subject = f"CRM CI {uuid.uuid4().hex}"
message = EmailMessage()
message["From"] = "ci@example.test"
message["To"] = "inbox@example.test"
message["Subject"] = subject
message.set_content("SMTP check")
with smtplib.SMTP("127.0.0.1", 1025, timeout=5) as smtp:
    smtp.send_message(message)

for _ in range(10):
    with urlopen("http://127.0.0.1:8025/api/v1/messages", timeout=5) as response:
        messages = json.load(response)["messages"]
    if any(item["Subject"] == subject for item in messages):
        print("Mailpit received the test email")
        break
    time.sleep(0.5)
else:
    raise RuntimeError("Mailpit did not receive the test email")
