import { supabase, STORAGE_BUCKETS, getBucketPublicUrl } from '@/lib/supabase';

export interface UploadProgressCallback {
  (progressPercent: number): void;
}

class CourseStorageService {
  private readonly MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
  private readonly ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

  async uploadCourseThumbnail(
    courseId: string,
    file: File,
    onProgress?: UploadProgressCallback
  ): Promise<string> {
    if (!this.ALLOWED_TYPES.includes(file.type)) {
      throw new Error(
        `Invalid file type (${file.type}). Please upload a JPG, PNG, WebP, or AVIF image.`
      );
    }

    if (file.size > this.MAX_FILE_SIZE_BYTES) {
      throw new Error('File size exceeds the 5MB limit. Please compress the image.');
    }

    const cleanCourseId = courseId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const extension = file.name.split('.').pop() || 'webp';
    const filePath = `course-thumbnails/${cleanCourseId}_${Date.now()}.${extension}`;

    onProgress?.(25);

    if (supabase) {
      const { error } = await supabase.storage
        .from(STORAGE_BUCKETS.COURSE_ASSETS)
        .upload(filePath, file, {
          contentType: file.type,
          upsert: true,
        });

      if (error) {
        throw new Error(`Failed to upload thumbnail: ${error.message}`);
      }

      onProgress?.(100);
      const url = getBucketPublicUrl(STORAGE_BUCKETS.COURSE_ASSETS, filePath);
      if (!url) {
        throw new Error('Uploaded thumbnail but failed to retrieve public URL.');
      }
      return url;
    }

    // Local preview fallback when Supabase credentials are not configured yet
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
    if (!imageUrl || !supabase) return false;
    const marker = `/storage/v1/object/public/${STORAGE_BUCKETS.COURSE_ASSETS}/`;
    const idx = imageUrl.indexOf(marker);
    if (idx === -1) return false;

    const objectPath = decodeURIComponent(imageUrl.slice(idx + marker.length));
    try {
      const { error } = await supabase.storage
        .from(STORAGE_BUCKETS.COURSE_ASSETS)
        .remove([objectPath]);
      return !error;
    } catch {
      return false;
    }
  }
}

export const courseStorageService = new CourseStorageService();
export default courseStorageService;
