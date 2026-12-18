"""Thin, zero-weight Python Client SDK for DepthCore 3D Ego-Vision Annotation API.

Usage (3 lines):
    client = DepthCoreClient(base_url="https://...", api_key="...", api_secret="...")
    quote = client.estimate(
        input_uri="oss://depthcore/raw/batch01/",
        output_uri="oss://depthcore/out/batch01/",
        camera_type="stereo",
        tasks=["depth", "slam"],
    )
    result = client.submit(quote_id=quote.quote_id).wait(poll_interval=30)
"""
from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import ssl
import time
import urllib.error
import urllib.parse
import urllib.request
import warnings
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Sequence


class DepthCoreAPIError(RuntimeError):
    """Structured error raised on non-2xx API responses."""

    def __init__(self, status_code: int, code: str, message: str, payload: Any = None) -> None:
        super().__init__(f"[HTTP {status_code}] {code}: {message}")
        self.status_code = status_code
        self.code = code
        self.message = message
        self.payload = payload


@dataclass(frozen=True)
class QuoteResult:
    quote_id: str
    expires_at: str
    clip_count: int
    total_duration_sec: float
    transfer_mode: str
    estimated_total_cny: str
    raw: Dict[str, Any]


class BatchHandle:
    """Convenience handle for polling, cancelling, or retrying failed clips in a submitted batch."""

    def __init__(self, client: "DepthCoreClient", batch_id: str, initial: Dict[str, Any]) -> None:
        self._client = client
        self.batch_id = batch_id
        self.initial = initial

    def status(self) -> Dict[str, Any]:
        return self._client.get_batch(self.batch_id)

    def wait(self, poll_interval: float = 30.0, timeout: Optional[float] = None, on_poll=None) -> Dict[str, Any]:
        t0 = time.monotonic()
        terminal = {"SUCCEEDED", "FAILED", "PARTIAL_SUCCEEDED", "CANCELLED"}
        consecutive_errs = 0
        while True:
            try:
                st = self.status()
                consecutive_errs = 0
            except DepthCoreAPIError as exc:
                if exc.status_code in (429, 502, 503, 504) and consecutive_errs < 5:
                    consecutive_errs += 1
                    retry_after = 0.0
                    if isinstance(exc.payload, dict) and exc.payload.get("retry_after_sec"):
                        retry_after = float(exc.payload["retry_after_sec"])
                    time.sleep(max(retry_after, min(60.0, poll_interval * consecutive_errs)))
                    continue
                raise
            except (urllib.error.URLError, TimeoutError, OSError):
                if consecutive_errs < 5:
                    consecutive_errs += 1
                    time.sleep(min(60.0, 3.0 * (2 ** consecutive_errs)))
                    continue
                raise
            if on_poll:
                on_poll(st)
            if st.get("status") in terminal:
                return st
            if timeout is not None and (time.monotonic() - t0) >= timeout:
                raise TimeoutError(f"Batch {self.batch_id} did not reach terminal state within {timeout}s")
            time.sleep(poll_interval)

    def cancel(self, idempotency_key: Optional[str] = None) -> Dict[str, Any]:
        return self._client.cancel_batch(self.batch_id, idempotency_key=idempotency_key)

    def retry_failed(self, idempotency_key: Optional[str] = None) -> Dict[str, Any]:
        return self._client.retry_failed(self.batch_id, idempotency_key=idempotency_key)


class DepthCoreClient:
    """Zero-dependency (stdlib-only) HMAC-SHA256 client for DepthCore Annotation API."""

    def __init__(
        self,
        base_url: str,
        api_key: str,
        api_secret: str,
        *,
        timeout: float = 60.0,
        verify_ssl: bool = True,
        ca_bundle: Optional[str] = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        if self.base_url.startswith("http://") and not (
            self.base_url.startswith("http://127.0.0.1") or self.base_url.startswith("http://localhost")
        ):
            warnings.warn(
                "DepthCoreClient configured with plaintext http:// base_url; use https:// in production.",
                UserWarning,
                stacklevel=2,
            )
        self.api_key = api_key
        self.api_secret = api_secret
        self.timeout = timeout
        if not verify_ssl:
            self._ssl_ctx = ssl._create_unverified_context()
        elif ca_bundle:
            self._ssl_ctx = ssl.create_default_context(cafile=ca_bundle)
        else:
            self._ssl_ctx = ssl.create_default_context()

    def _sign_headers(self, method: str, path_with_query: str, body_bytes: bytes) -> Dict[str, str]:
        ts = str(int(time.time()))
        nonce = secrets.token_hex(16)
        body_sha = hashlib.sha256(body_bytes).hexdigest()
        canonical = f"{method.upper()}\n{path_with_query}\n{ts}\n{nonce}\n{body_sha}"
        sig = hmac.new(self.api_secret.encode("utf-8"), canonical.encode("utf-8"), hashlib.sha256).hexdigest()
        return {
            "X-DC-Key": self.api_key,
            "X-DC-Timestamp": ts,
            "X-DC-Nonce": nonce,
            "X-DC-Signature": sig,
        }

    def _request(
        self,
        method: str,
        path: str,
        body: Optional[Dict[str, Any]] = None,
        *,
        extra_headers: Optional[Dict[str, str]] = None,
        signed: bool = True,
    ) -> Dict[str, Any]:
        url = f"{self.base_url}{path}"
        parsed = urllib.parse.urlsplit(url)
        path_with_query = parsed.path + (f"?{parsed.query}" if parsed.query else "")
        body_bytes = json.dumps(body, separators=(",", ":"), ensure_ascii=False).encode("utf-8") if body is not None else b""

        headers = {"Accept": "application/json"}
        if body is not None:
            headers["Content-Type"] = "application/json"
        if signed:
            headers.update(self._sign_headers(method, path_with_query, body_bytes))
        if extra_headers:
            headers.update(extra_headers)

        req = urllib.request.Request(url, data=body_bytes if body is not None else None, headers=headers, method=method.upper())
        try:
            with urllib.request.urlopen(req, timeout=self.timeout, context=self._ssl_ctx) as resp:
                raw = resp.read().decode("utf-8")
                return json.loads(raw) if raw else {}
        except urllib.error.HTTPError as exc:
            raw_err = exc.read().decode("utf-8", errors="replace")
            try:
                err_obj = json.loads(raw_err)
            except Exception:
                err_obj = {"detail": {"code": f"HTTP_{exc.code}", "message": raw_err}}
            detail = err_obj.get("detail", err_obj) if isinstance(err_obj, dict) else {"code": f"HTTP_{exc.code}", "message": raw_err}
            if isinstance(detail, dict):
                raise DepthCoreAPIError(exc.code, str(detail.get("code", f"HTTP_{exc.code}")), str(detail.get("message", raw_err)), detail) from exc
            raise DepthCoreAPIError(exc.code, f"HTTP_{exc.code}", str(detail), err_obj) from exc

    def health(self) -> Dict[str, Any]:
        return self._request("GET", "/healthz", signed=False)

    def pricing(self) -> Dict[str, Any]:
        return self._request("GET", "/v1/pricing", signed=False)

    def estimate(
        self,
        *,
        input_uri: str,
        output_uri: str,
        camera_type: str,
        tasks: Sequence[str],
        existing_depth_uri: Optional[str] = None,
        checker_profile: str = "tier1_standard",
        allow_non_internal_transfer: bool = False,
    ) -> QuoteResult:
        payload: Dict[str, Any] = {
            "input_oss_uri": input_uri,
            "output_oss_uri": output_uri,
            "camera_type": camera_type,
            "tasks": list(tasks),
            "checker_profile": checker_profile,
            "allow_non_internal_transfer": allow_non_internal_transfer,
        }
        if existing_depth_uri:
            payload["existing_depth_oss_uri"] = existing_depth_uri
        data = self._request("POST", "/v1/batches/estimate", payload)
        return QuoteResult(
            quote_id=data["quote_id"],
            expires_at=data["expires_at"],
            clip_count=int(data["clip_count"]),
            total_duration_sec=float(data["total_duration_sec"]),
            transfer_mode=str(data["transfer"]["mode"]),
            estimated_total_cny=str(data["pricing"]["estimated_total_cny"]),
            raw=data,
        )

    def submit(
        self,
        *,
        quote_id: Optional[str] = None,
        idempotency_key: Optional[str] = None,
        input_uri: Optional[str] = None,
        output_uri: Optional[str] = None,
        camera_type: Optional[str] = None,
        tasks: Optional[Sequence[str]] = None,
        existing_depth_uri: Optional[str] = None,
        checker_profile: str = "tier1_standard",
        allow_non_internal_transfer: bool = False,
    ) -> BatchHandle:
        idem = idempotency_key or f"dc-{secrets.token_hex(12)}"
        payload: Dict[str, Any] = {}
        if quote_id:
            payload["quote_id"] = quote_id
        else:
            payload.update(
                {
                    "input_oss_uri": input_uri,
                    "output_oss_uri": output_uri,
                    "camera_type": camera_type,
                    "tasks": list(tasks or []),
                    "checker_profile": checker_profile,
                    "allow_non_internal_transfer": allow_non_internal_transfer,
                }
            )
            if existing_depth_uri:
                payload["existing_depth_oss_uri"] = existing_depth_uri
        data = self._request("POST", "/v1/batches", payload, extra_headers={"Idempotency-Key": idem})
        return BatchHandle(self, data["batch_id"], data)

    def get_batch(self, batch_id: str) -> Dict[str, Any]:
        return self._request("GET", f"/v1/batches/{batch_id}")

    def wait_for_batch(
        self,
        batch_id: str,
        *,
        poll_interval: float = 30.0,
        timeout: Optional[float] = None,
        on_poll=None,
    ) -> Dict[str, Any]:
        """Poll a batch_id until it reaches a terminal state (SUCCEEDED / PARTIAL_SUCCEEDED / FAILED / CANCELLED)."""
        return BatchHandle(self, batch_id, {}).wait(
            poll_interval=poll_interval, timeout=timeout, on_poll=on_poll
        )

    def cancel_batch(self, batch_id: str, idempotency_key: Optional[str] = None) -> Dict[str, Any]:
        headers = {"Idempotency-Key": idempotency_key} if idempotency_key else None
        return self._request("POST", f"/v1/batches/{batch_id}/actions", {"action": "cancel"}, extra_headers=headers)

    def retry_failed(self, batch_id: str, idempotency_key: Optional[str] = None) -> Dict[str, Any]:
        headers = {"Idempotency-Key": idempotency_key} if idempotency_key else None
        return self._request("POST", f"/v1/batches/{batch_id}/actions", {"action": "retry_failed"}, extra_headers=headers)
