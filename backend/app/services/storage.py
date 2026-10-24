import os
import uuid
import hashlib
from typing import Tuple
from backend.app.core.config import settings


class StorageService:
    def __init__(self, base_dir: str = settings.STORAGE_DIR):
        self.base_dir = os.path.abspath(base_dir)
        os.makedirs(self.base_dir, exist_ok=True)

    def save_file(self, content: bytes, original_filename: str, patient_id: int) -> Tuple[str, str, int]:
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
        full_path = os.path.join(patient_dir, unique_filename)
        
        with open(full_path, "wb") as f:
            f.write(content)
            
        relative_path = os.path.join(f"patient_{patient_id}", unique_filename)
        return relative_path, sha256, file_size

    def get_full_path(self, relative_path: str) -> str:
        # Prevent directory traversal attacks
        safe_path = os.path.abspath(os.path.join(self.base_dir, relative_path))
        if not safe_path.startswith(self.base_dir):
            raise ValueError("Insecure path traversal detected")
        return safe_path

    def read_file(self, relative_path: str) -> bytes:
        full_path = self.get_full_path(relative_path)
        if not os.path.isfile(full_path):
            raise FileNotFoundError("Medical record file not found on storage")
        with open(full_path, "rb") as f:
            return f.read()


storage_service = StorageService()
