import os
import uuid
import hashlib
from urllib.parse import quote
from typing import Tuple
import httpx
from backend.app.core.config import settings


class StorageService:
    def __init__(self, base_dir: str = settings.STORAGE_DIR):
        self.base_dir = os.path.abspath(base_dir)
        os.makedirs(self.base_dir, exist_ok=True)
        self.supabase_url = settings.SUPABASE_URL.rstrip("/") if settings.SUPABASE_URL else None
        self.supabase_bucket = settings.SUPABASE_STORAGE_BUCKET
        self.supabase_headers = {
            "apikey": settings.SUPABASE_SERVICE_ROLE_KEY or "",
            "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY or ''}",
        }

    @property
    def uses_supabase_storage(self) -> bool:
        return self.supabase_url is not None

    def _storage_url(self, relative_path: str) -> str:
        safe_bucket = quote(self.supabase_bucket, safe="")
        safe_path = quote(relative_path.replace("\\", "/"), safe="/")
        return f"{self.supabase_url}/storage/v1/object/{safe_bucket}/{safe_path}"

    def save_file(self, content: bytes, original_filename: str, patient_id: int, content_type: str = "application/octet-stream") -> Tuple[str, str, int]:
        """
        Saves file bytes securely into isolated patient subdirectory using UUID filenames.
        Returns (relative_file_path, sha256_hash, file_size)
        """
        sha256 = hashlib.sha256(content).hexdigest()
        file_size = len(content)
        
        # Keep extension safe
        _, ext = os.path.splitext(original_filename)
        safe_ext = ext.lower() if ext else ".bin"
        
        patient_dir = os.path.join(self.base_dir, f"patient_{patient_id}")
        os.makedirs(patient_dir, exist_ok=True)
        
        unique_filename = f"{uuid.uuid4().hex}{safe_ext}"
        relative_path = f"patient_{patient_id}/{unique_filename}"
        if self.uses_supabase_storage:
            response = httpx.post(
                self._storage_url(relative_path),
                content=content,
                headers={**self.supabase_headers, "Content-Type": content_type, "x-upsert": "false"},
                timeout=30.0,
            )
            response.raise_for_status()
        else:
            full_path = os.path.join(patient_dir, unique_filename)
            with open(full_path, "wb") as f:
                f.write(content)
        return relative_path, sha256, file_size

    def get_full_path(self, relative_path: str) -> str:
        # Prevent directory traversal attacks
        safe_path = os.path.abspath(os.path.join(self.base_dir, relative_path))
        if not safe_path.startswith(self.base_dir):
            raise ValueError("Insecure path traversal detected")
        return safe_path

    def read_file(self, relative_path: str) -> bytes:
        if self.uses_supabase_storage:
            response = httpx.get(
                self._storage_url(relative_path),
                headers=self.supabase_headers,
                timeout=30.0,
            )
            if response.status_code == 404:
                raise FileNotFoundError("Medical record file not found in private Supabase Storage")
            response.raise_for_status()
            return response.content

        full_path = self.get_full_path(relative_path)
        if not os.path.isfile(full_path):
            raise FileNotFoundError("Medical record file not found on storage")
        with open(full_path, "rb") as f:
            return f.read()


storage_service = StorageService()
