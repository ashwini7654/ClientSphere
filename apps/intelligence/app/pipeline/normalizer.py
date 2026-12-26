from __future__ import annotations

import re
from typing import Optional

EMAIL_REGEX = re.compile(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")
LEGAL_SUFFIX_REGEX = re.compile(r"\b(inc|llc|ltd|corp|co|gmbh|plc)\.?$", re.IGNORECASE)


def normalize_email(email: str | None) -> str | None:
    if not email:
        return None
    cleaned = email.strip().lower()
    if not EMAIL_REGEX.match(cleaned):
        return None
    return cleaned


def normalize_phone(phone: str | None) -> str:
    if not phone:
        return ""
    stripped = phone.strip()
    has_plus = stripped.startswith("+")
    digits = re.sub(r"\D", "", stripped)
    if not digits:
        return ""
    return f"+{digits}" if has_plus else digits


def extract_domain(email: str | None, website: str | None = None) -> str:
    if email and "@" in email:
        return email.split("@", 1)[1].strip().lower()
    if website:
        cleaned = website.strip().lower()
        cleaned = re.sub(r"^https?://", "", cleaned)
        return cleaned.split("/", 1)[0]
    return ""


def normalize_company_name(name: str | None) -> str:
    if not name:
        return ""
    collapsed = re.sub(r"\s+", " ", name.strip())
    without_suffix = LEGAL_SUFFIX_REGEX.sub("", collapsed).strip(" ,.")
    return without_suffix.lower()
