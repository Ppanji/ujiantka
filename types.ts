
export type Role = 'GURU' | 'SISWA';

export interface User {
  username: string;
  name: string;
  role: Role;
  classId?: string; // Optional, specific for Students (e.g., "VIII A")
}

export type QuestionType = 'PILIHAN_GANDA' | 'ISIAN_SINGKAT' | 'URAIAN' | 'BENAR_SALAH' | 'MENJODOHKAN';

export interface Question {
  id: string;
  text: string;
  imageUrl?: string; // URL gambar dari Google Drive
  type: QuestionType;
  passage?: string; // Teks bacaan/wacana/stimulus panjang
  options?: string[]; // For multiple choice
  matchingPairs?: { left: string; right: string }[]; // For Matching: Left side prompt, Right side answer
  correctKey?: string; // For auto-grading (index, text, or "true"/"false")
}

export type ExamStatus = 'DRAFT' | 'DIBUKA' | 'DITUTUP';

export interface Exam {
  id: string;
  title: string;
  classGrade: string; // e.g., "VIII B"
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  durationMinutes: number;
  token: string;
  status: ExamStatus;
  questions: Question[];
  areResultsPublished?: boolean; // New field to control result visibility
  randomizeQuestions?: boolean; // New: Acak urutan soal
  randomizeOptions?: boolean;   // New: Acak urutan opsi jawaban (PG)
}

export type NoiseLevel = 'TENANG' | 'WARNING' | 'BERISIK';

export interface StudentAttempt {
  examId: string;
  studentName: string;
  answers: Record<string, string>; // questionId -> answer (For matching, value is JSON string)
  isSubmitted: boolean;
  score?: number;
  submittedAt?: string;
  violationCount?: number; // NEW: Track cheating attempts
}

// NEW: For Real-time monitoring
export interface StudentProgress {
  examId: string;
  studentName: string;
  answeredCount: number;
  totalQuestions: number;
  lastActive: string; // ISO String
  status: 'WORKING' | 'SUBMITTED' | 'IDLE';
  violationCount?: number; // NEW: Live tracking of violations
}

export interface AppState {
  currentUser: User | null;
  exams: Exam[];
  activeExamId: string | null;
  attempts: StudentAttempt[];
  noiseLevel: NoiseLevel;
  liveProgress: StudentProgress[];
}
