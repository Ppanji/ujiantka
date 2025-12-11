
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Exam, StudentAttempt } from '../../types';
import { Button, Card, Badge, DialogOverlay, Input, AlertDialog } from '../ui/brutalist';
import { ArrowLeft, User, TrendingUp, Award, Clock, Share2, EyeOff, FileText, Check, X } from 'lucide-react';

interface ExamResultsProps {
  exam: Exam;
  onBack: () => void;
}

export const ExamResults: React.FC<ExamResultsProps> = ({ exam: initialExam, onBack }) => {
  const { exams, attempts, publishResults, updateScore } = useApp();
  const [selectedAttempt, setSelectedAttempt] = useState<StudentAttempt | null>(null);
  const [manualScore, setManualScore] = useState<string>('');
  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState({ title: '', message: '' });

  // FIX: Get the latest version of the exam from context
  const exam = exams.find(e => e.id === initialExam.id) || initialExam;

  // Filter attempts for this exam
  const examAttempts = attempts.filter(a => a.examId === exam.id);

  // Calculate stats
  const totalStudents = examAttempts.length;
  const averageScore = totalStudents > 0 
    ? Math.round(examAttempts.reduce((acc, curr) => acc + (curr.score || 0), 0) / totalStudents) 
    : 0;
  const highestScore = totalStudents > 0 
    ? Math.max(...examAttempts.map(a => a.score || 0)) 
    : 0;

  const togglePublish = () => {
    const newVal = !exam.areResultsPublished;
    publishResults(exam.id, newVal);
  };

  const handleOpenReview = (attempt: StudentAttempt) => {
    setSelectedAttempt(attempt);
    setManualScore(attempt.score?.toString() || '0');
  };

  const handleUpdateScore = () => {
    if (selectedAttempt) {
      const scoreNum = parseInt(manualScore);
      if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 100) {
        setAlertMessage({ title: 'Nilai Tidak Valid', message: 'Nilai harus angka 0-100' });
        setShowAlert(true);
        return;
      }
      updateScore(exam.id, selectedAttempt.studentName, scoreNum);
      setSelectedAttempt(null);
    }
  };

  // Helper to render student's answer for specific question type
  const renderAnswer = (qId: string, type: string, correctKey?: string, matchingPairs?: any[]) => {
    if (!selectedAttempt) return null;
    const ans = selectedAttempt.answers[qId] || '-';
    
    if (type === 'PILIHAN_GANDA' || type === 'BENAR_SALAH') {
        const isCorrect = ans === correctKey;
        return (
            <div className={`font-bold ${isCorrect ? 'text-green-600' : 'text-red-500'}`}>
                Jawab: {ans} {isCorrect ? '✅' : `❌ (Kunci: ${correctKey})`}
            </div>
        );
    }
    
    if (type === 'MENJODOHKAN') {
        return <div className="text-sm italic opacity-70">Jawaban Menjodohkan (Cek JSON: {ans.substring(0,20)}...)</div>;
    }
    
    if (type === 'URAIAN') {
        return (
            <div className="bg-yellow-50 p-2 border border-black/20 mt-1">
                <p className="font-medium whitespace-pre-wrap">{ans}</p>
            </div>
        );
    }
    
    // Default
    return <div className="font-bold">{ans}</div>;
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-right duration-300">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
            <Button variant="outline" size="icon" onClick={onBack}>
            <ArrowLeft />
            </Button>
            <div>
            <h2 className="text-xl font-black">Hasil Ujian: {exam.title}</h2>
            <p className="text-sm opacity-60 font-bold">{exam.classGrade} • {exam.date}</p>
            </div>
        </div>

        <div className="flex items-center gap-2">
            <span className="text-sm font-bold mr-2">
                Status Nilai: {exam.areResultsPublished ? <span className="text-green-600">DIPUBLIKASIKAN ✅</span> : <span className="text-red-500">DISEMBUNYIKAN 🔒</span>}
            </span>
            <Button 
                variant={exam.areResultsPublished ? 'destructive' : 'secondary'} 
                size="sm"
                onClick={togglePublish}
                className="flex items-center gap-2 transition-all active:scale-95"
            >
                {exam.areResultsPublished ? <><EyeOff className="w-4 h-4" /> Sembunyikan</> : <><Share2 className="w-4 h-4" /> Umumkan Nilai</>}
            </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-[#4F46E5] text-white">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-bold opacity-80 text-sm mb-1">Total Siswa</p>
              <h3 className="text-4xl font-black">{totalStudents}</h3>
            </div>
            <User className="w-8 h-8 opacity-50" />
          </div>
        </Card>
        
        <Card className="bg-[#51CF66] text-black">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-bold opacity-80 text-sm mb-1">Rata-rata Nilai</p>
              <h3 className="text-4xl font-black">{averageScore}</h3>
            </div>
            <TrendingUp className="w-8 h-8 opacity-50" />
          </div>
        </Card>

        <Card className="bg-[#FFD43B] text-black">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-bold opacity-80 text-sm mb-1">Nilai Tertinggi</p>
              <h3 className="text-4xl font-black">{highestScore}</h3>
            </div>
            <Award className="w-8 h-8 opacity-50" />
          </div>
        </Card>
      </div>

      {/* Results Table */}
      <Card className="p-0 overflow-hidden">
        <div className="p-4 border-b-4 border-black bg-gray-100 flex justify-between items-center">
           <h3 className="font-black text-lg">Daftar Pengumpulan</h3>
           <Badge variant="default">{totalStudents} Data</Badge>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-black text-white">
              <tr>
                <th className="p-3 font-bold text-sm">No</th>
                <th className="p-3 font-bold text-sm">Nama Siswa</th>
                <th className="p-3 font-bold text-sm">Waktu Submit</th>
                <th className="p-3 font-bold text-sm text-right">Nilai Akhir</th>
                <th className="p-3 font-bold text-sm text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-black/10">
              {examAttempts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center font-bold opacity-50">
                    Belum ada siswa yang mengumpulkan ujian ini.
                  </td>
                </tr>
              ) : (
                examAttempts.map((attempt, idx) => (
                  <tr key={idx} className="hover:bg-yellow-50 transition-colors font-medium">
                    <td className="p-3 border-r-2 border-black/10 w-12 text-center">{idx + 1}</td>
                    <td className="p-3 border-r-2 border-black/10">{attempt.studentName}</td>
                    <td className="p-3 border-r-2 border-black/10 text-sm">
                      <div className="flex items-center gap-2">
                        <Clock className="w-3 h-3" />
                        {attempt.submittedAt ? new Date(attempt.submittedAt).toLocaleTimeString('id-ID') : '-'}
                      </div>
                    </td>
                    <td className="p-3 text-right">
                      <span className={`inline-block px-2 py-1 border-2 border-black font-black ${
                        (attempt.score || 0) >= 75 ? 'bg-[#51CF66]' : 'bg-[#FF6B6B] text-white'
                      }`}>
                        {attempt.score}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                        <Button variant="outline" size="sm" onClick={() => handleOpenReview(attempt)} className="text-xs h-8">
                            <FileText className="w-3 h-3 mr-1" /> Periksa / Edit
                        </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* REVIEW & GRADING MODAL */}
      <DialogOverlay isOpen={!!selectedAttempt} onClose={() => setSelectedAttempt(null)}>
         {selectedAttempt && (
             <div className="max-h-[80vh] flex flex-col">
                 <div className="flex justify-between items-start mb-4 border-b-2 border-black pb-4">
                    <div>
                        <h3 className="font-black text-xl">{selectedAttempt.studentName}</h3>
                        <p className="text-sm opacity-60 font-bold">Review Jawaban</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setSelectedAttempt(null)}>
                        <X />
                    </Button>
                 </div>

                 {/* Questions Review List */}
                 <div className="flex-1 overflow-y-auto pr-2 space-y-4 mb-4">
                    {exam.questions.map((q, idx) => (
                        <div key={q.id} className="border-2 border-black p-3 bg-white shadow-[2px_2px_0px_0px_#ccc]">
                            <div className="flex justify-between mb-2">
                                <Badge variant={q.type === 'URAIAN' ? 'warning' : 'default'}>{idx + 1}. {q.type}</Badge>
                                {q.type === 'URAIAN' && <span className="text-xs font-bold text-red-500 animate-pulse">PERLU CEK MANUAL</span>}
                            </div>
                            <p className="text-sm font-bold mb-2 opacity-80">{q.text}</p>
                            
                            {/* Render Answer Logic */}
                            <div className="bg-gray-50 p-2 border border-black/10 text-sm">
                                {renderAnswer(q.id, q.type, q.correctKey, q.matchingPairs)}
                            </div>
                        </div>
                    ))}
                 </div>

                 {/* Manual Grading Input */}
                 <div className="bg-[#4F46E5] p-4 text-white border-2 border-black shadow-[4px_4px_0px_0px_#000]">
                    <label className="block font-bold text-sm mb-1 uppercase tracking-wider">Update Nilai Akhir</label>
                    <div className="flex gap-2">
                        <Input 
                            type="number" 
                            value={manualScore} 
                            onChange={(e) => setManualScore(e.target.value)}
                            className="text-black font-black text-xl w-24 text-center"
                        />
                        <Button variant="secondary" className="flex-1" onClick={handleUpdateScore}>
                            <Check className="w-5 h-5 mr-2" /> Simpan Nilai Baru
                        </Button>
                    </div>
                    <p className="text-[10px] mt-2 opacity-80">
                        *Masukkan nilai total (0-100) setelah memeriksa jawaban esai. Nilai ini akan menggantikan nilai otomatis sistem.
                    </p>
                 </div>
             </div>
         )}
      </DialogOverlay>

      <AlertDialog
        isOpen={showAlert}
        onClose={() => setShowAlert(false)}
        title={alertMessage.title}
        message={alertMessage.message}
        variant="warning"
      />
    </div>
  );
};
