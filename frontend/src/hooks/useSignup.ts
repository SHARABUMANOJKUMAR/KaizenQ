import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { doc, setDoc } from 'firebase/firestore';
import { authService } from '@/services/authService';
import { adminNotificationService } from '@/services/adminNotificationService';
import { db } from '@/lib/firebase';
import type { StudentSignupFormData } from '@/types/auth';
import type { StudentFirestoreDocument } from '@/types/student';

export const useSignup = () => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleStudentSignup = async (formData: StudentSignupFormData) => {
    setIsSubmitting(true);
    setError(null);

    try {
      const { fullName, email, password, githubUrl, linkedinUrl, portfolioUrl } = formData;
      const normalizedEmail = email.toLowerCase().trim();

      const user = await authService.registerStudentUser(normalizedEmail, password, fullName);
      const now = new Date().toISOString();
      const studentDoc: StudentFirestoreDocument = {
        uid: user.uid,
        fullName: fullName.trim(),
        email: normalizedEmail,
        githubUrl: githubUrl.trim(),
        linkedinUrl: linkedinUrl ? linkedinUrl.trim() : '',
        portfolioUrl: portfolioUrl ? portfolioUrl.trim() : '',
        emailVerified: true,
        status: 'active',
        role: 'student',
        createdAt: now,
        updatedAt: now,
        lastLogin: null,
      };

      try {
        const raw = localStorage.getItem('shaivika_realtime_students_v3');
        const list = raw ? JSON.parse(raw) : [];
        const arr = Array.isArray(list) ? list : [];
        arr.unshift({ ...studentDoc, id: user.uid, name: fullName.trim(), courses: 0, joined: now });
        localStorage.setItem('shaivika_realtime_students_v3', JSON.stringify(arr));
      } catch {}

      if (db) {
        try {
          await setDoc(
            doc(db, 'profiles', user.uid),
            {
              id: user.uid,
              uid: user.uid,
              email: normalizedEmail,
              fullName: fullName.trim(),
              full_name: fullName.trim(),
              role: 'student',
              status: 'Active',
              githubUrl: githubUrl.trim(),
              github_url: githubUrl.trim(),
              linkedin: linkedinUrl ? linkedinUrl.trim() : '',
              portfolio: portfolioUrl ? portfolioUrl.trim() : '',
              createdAt: now,
              updatedAt: now,
            },
            { merge: true }
          );
        } catch {}
      }

      try {
        adminNotificationService.addNotification({
          type: 'NEW_STUDENT',
          title: 'New Student Registration',
          message: `${fullName.trim()} (${normalizedEmail}) enrolled on the platform.`,
          link: '/admin/students',
        });
      } catch (e) {
        console.warn('Failed to post signup notification:', e);
      }

      toast.success('Account created successfully! You can now sign in.');
      navigate(`/auth/login?email=${encodeURIComponent(normalizedEmail)}`, {
        replace: true,
        state: {
          email: normalizedEmail,
          fullName: fullName.trim(),
        },
      });
    } catch (err: any) {
      const errorMessage = err?.message || 'Failed to complete registration. Please try again.';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    handleStudentSignup,
    isSubmitting,
    error,
  };
};
