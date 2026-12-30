from __future__ import annotations

import json
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOADS_DIR = BASE_DIR / "uploads"
OUTPUTS_DIR = BASE_DIR / "outputs"
DB_PATH = BASE_DIR / "jobs_db.json"

UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)


class JobStore:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._jobs: Dict[str, Dict[str, Any]] = {}
        self._load()

    def _load(self) -> None:
        if not DB_PATH.exists():
            return
        try:
            data = json.loads(DB_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                # Mark any leftover running jobs from an unclean restart as failed
                for job in data.values():
                    if job.get("status") in ("queued", "processing"):
                        job["status"] = "failed"
                        job["error"] = "Interrupted by server restart"
                self._jobs = data
        except Exception:
            self._jobs = {}

    def _save_locked(self) -> None:
        try:
            DB_PATH.write_text(json.dumps(self._jobs, indent=2), encoding="utf-8")
        except Exception:
            pass

    def create(
        self,
        *,
        media_type: str,
        original_filename: str,
        input_rel_path: str,
        settings: Dict[str, Any],
        input_meta: Dict[str, Any],
    ) -> Dict[str, Any]:
        job_id = uuid.uuid4().hex[:12]
        now = time.time()
        job: Dict[str, Any] = {
            "id": job_id,
            "media_type": media_type,
            "original_filename": original_filename,
            "input_url": f"/media/uploads/{input_rel_path}",
            "output_url": None,
            "status": "queued",
            "progress": 0,
            "stage": "Queued",
            "engine_used": None,
            "settings": settings,
            "input_meta": input_meta,
            "output_meta": None,
            "error": None,
            "created_at": now,
            "completed_at": None,
            "duration_sec": None,
        }
        with self._lock:
            self._jobs[job_id] = job
            self._save_locked()
        return dict(job)

    def update(self, job_id: str, **fields: Any) -> Optional[Dict[str, Any]]:
        with self._lock:
            job = self._jobs.get(job_id)
            if not job:
                return None
            job.update(fields)
            self._save_locked()
            return dict(job)

    def get(self, job_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            job = self._jobs.get(job_id)
            return dict(job) if job else None

    def list_recent(self, limit: int = 30) -> List[Dict[str, Any]]:
        with self._lock:
            items = sorted(
                self._jobs.values(),
                key=lambda x: x.get("created_at", 0),
                reverse=True,
            )
            return [dict(item) for item in items[:limit]]

    def delete(self, job_id: str) -> bool:
        with self._lock:
            job = self._jobs.pop(job_id, None)
            if not job:
                return False
            self._save_locked()
        # Clean up files best-effort
        for url_key, base in (("input_url", UPLOADS_DIR), ("output_url", OUTPUTS_DIR)):
            url = job.get(url_key)
            if url:
                fname = Path(url).name
                fpath = base / fname
                try:
                    if fpath.exists():
                        fpath.unlink()
                except Exception:
                    pass
        return True


job_store = JobStore()
