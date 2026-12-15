import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { firebaseStorage } from '@/lib/firebase';

export interface UploadProgressCallback {
  (progressPercent: number): void;
}

class CourseStorageService {
  private readonly MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
  private readonly ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

  async uploadCourseThumbnail(
    file: File,
    courseKey: string,
    onProgress?: UploadProgressCallback
  ): Promise<string> {
    if (!this.ALLOWED_TYPES.includes(file.type)) {
      throw new Error('Unsupported image format. Use JPG, PNG, WebP, or AVIF.');
    }
    if (file.size > this.MAX_FILE_SIZE_BYTES) {
      throw new Error('Image file exceeds 5 MB size limit.');
    }

    const ext = file.name.split('.').pop() || 'png';
    const safeKey = (courseKey || 'course').replace(/[^a-zA-Z0-9_-]/g, '_');
    const filePath = `course-assets/thumbnails/${safeKey}_${Date.now()}.${ext}`;

    onProgress?.(25);

    if (firebaseStorage) {
      const storageRef = ref(firebaseStorage, filePath);
      await uploadBytes(storageRef, file, { contentType: file.type });
      onProgress?.(75);
      const url = await getDownloadURL(storageRef);
      onProgress?.(100);
      return url;
    }

    // Local preview fallback when Firebase Storage is not configured
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        onProgress?.(100);
        resolve(String(reader.result || ''));
      };
      reader.onerror = () => reject(new Error('Failed to read local image file.'));
      reader.readAsDataURL(file);
    });
  }

  async deleteCourseThumbnail(imageUrl?: string): Promise<boolean> {
    if (!imageUrl || !firebaseStorage) return false;
    try {
      const storageRef = ref(firebaseStorage, imageUrl);
      await deleteObject(storageRef);
      return true;
    } catch {
      return false;
    }
  }
}

export const courseStorageService = new CourseStorageService();
