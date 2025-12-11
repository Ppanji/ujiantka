
import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Button, Card, Badge, ConfirmDialog } from '../ui/brutalist';
import { Plus, Users, Settings, Volume2, VolumeX, AlertTriangle, Eye, EyeOff, Edit, FileText, Trash2, BarChart3, RotateCcw, Activity } from 'lucide-react';
import { ExamForm } from './ExamForm';
import { QuestionManager } from './QuestionManager';
import { ExamResults } from './ExamResults';
import { LiveMonitor } from './LiveMonitor';
import { Exam } from '../../types';

type ViewState = 'LIST' | 'FORM' | 'QUESTIONS' | 'RESULTS' | 'LIVE';

export const TeacherDashboard: React.FC = () => {
  const { exams, noiseLevel, setNoiseLevel, toggleExamStatus, addExam, updateExam, deleteExam, resetSystem } = useApp();
  
  const [view, setView] = useState<ViewState>('LIST');
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [examToDelete, setExamToDelete] = useState<string | null>(null);

  const handleCreate = () => {
    setSelectedExam(null);
    setView('FORM');
  };

  const handleEdit = (exam: Exam) => {
    setSelectedExam(exam);
    setView('FORM');
  };

  const handleManageQuestions = (exam: Exam) => {
    setSelectedExam(exam);
    setView('QUESTIONS');
  };

  const handleViewResults = (exam: Exam) => {
    setSelectedExam(exam);
    setView('RESULTS');
  };

  const handleLiveMonitor = (exam: Exam) => {
    setSelectedExam(exam);
    setView('LIVE');
  };

  const handleSaveExam = (exam: Exam) => {
    if (selectedExam) {
      updateExam(exam);
    } else {
      addExam(exam);
    }
    setView('LIST');
  };

  const handleDelete = (id: string) => {
    setExamToDelete(id);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = () => {
    if (examToDelete) {
      deleteExam(examToDelete);
      setExamToDelete(null);
    }
  };
  
  const handleReset = () => {
    setShowResetConfirm(true);
  };

  const confirmReset = () => {
    resetSystem();
  };

  const formatTime = (timeStr: string) => {
    if (!timeStr) return '--:--';
    if (timeStr.includes('T') || timeStr.includes('Z')) {
      try {
        const date = new Date(timeStr);
        return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':');
      } catch (e) {
        return timeStr.slice(0, 5);
      }
    }
    return timeStr.slice(0, 5);
  };

  // Render Sub-Components based on View State
  if (view === 'FORM') {
    return <ExamForm initialData={selectedExam} onSave={handleSaveExam} onCancel={() => setView('LIST')} />;
  }

  if (view === 'QUESTIONS' && selectedExam) {
    return <QuestionManager exam={selectedExam} onUpdateExam={updateExam} onBack={() => setView('LIST')} />;
  }

  if (view === 'RESULTS' && selectedExam) {
    return <ExamResults exam={selectedExam} onBack={() => setView('LIST')} />;
  }

  if (view === 'LIVE' && selectedExam) {
    return <LiveMonitor exam={selectedExam} onBack={() => setView('LIST')} />;
  }

  // Default List View
  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Noise Control Center */}
      <Card className="bg-black text-white border-gray-800 shadow-[6px_6px_0px_0px_rgba(0,0,0,0.3)]">
        <div className="flex justify-between items-center mb-4">
           <h2 className="text-xl font-black flex items-center gap-2">
              <Settings className="w-6 h-6" /> Kontrol Kelas (Noise Level)
           </h2>
           <Button variant="destructive" size="sm" onClick={handleReset} title="Reset semua data">
              <RotateCcw className="w-4 h-4 mr-2" /> Reset Sistem
           </Button>
        </div>
        
        <div className="grid grid-cols-3 gap-4">
          <Button 
            variant={noiseLevel === 'TENANG' ? 'primary' : 'outline'}
            className={noiseLevel === 'TENANG' ? 'bg-[#51CF66] text-black border-white' : 'bg-transparent text-white border-white'}
            onClick={() => setNoiseLevel('TENANG')}
            title="Setel status kelas menjadi Tenang"
          >
            <Volume2 className="mb-1 block mx-auto" /> Tenang
          </Button>
          <Button 
            variant={noiseLevel === 'WARNING' ? 'primary' : 'outline'}
            className={noiseLevel === 'WARNING' ? 'bg-[#FFD43B] text-black border-white' : 'bg-transparent text-white border-white'}
            onClick={() => setNoiseLevel('WARNING')}
            title="Setel status kelas menjadi Warning (Perhatian)"
          >
            <AlertTriangle className="mb-1 block mx-auto" /> Warning
          </Button>
          <Button 
            variant={noiseLevel === 'BERISIK' ? 'primary' : 'outline'}
            className={noiseLevel === 'BERISIK' ? 'bg-[#FF6B6B] text-black border-white' : 'bg-transparent text-white border-white'}
            onClick={() => setNoiseLevel('BERISIK')}
            title="Setel status kelas menjadi Berisik"
          >
            <VolumeX className="mb-1 block mx-auto" /> Berisik
          </Button>
        </div>
      </Card>

      {/* Exam Management */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-black">Daftar Ujian</h2>
          <Button variant="primary" size="sm" onClick={handleCreate} className="flex items-center gap-2">
            <Plus className="w-4 h-4" /> Buat Ujian Baru
          </Button>
        </div>

        <div className="overflow-x-auto bg-white border-2 border-black shadow-[4px_4px_0px_0px_#000]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b-4 border-black bg-gray-100">
                <th className="p-4 font-black text-sm uppercase tracking-wider">Judul & Kelas</th>
                <th className="p-4 font-black text-sm uppercase tracking-wider">Waktu Pelaksanaan</th>
                <th className="p-4 font-black text-sm uppercase tracking-wider">Token</th>
                <th className="p-4 font-black text-sm uppercase tracking-wider">Status</th>
                <th className="p-4 font-black text-sm uppercase tracking-wider text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-black/10">
              {exams.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center opacity-50 font-bold">Belum ada data ujian. Silakan buat baru.</td>
                </tr>
              ) : (
                exams.map(exam => (
                  <tr key={exam.id} className="group hover:bg-[#FDFDF7] transition-colors">
                    <td className="p-4">
                      <div className="font-bold text-lg leading-tight">{exam.title}</div>
                      <span className="text-xs font-bold text-gray-500 bg-gray-200 px-1 rounded">{exam.classGrade}</span>
                      <div className="mt-1 text-xs opacity-70">{exam.questions.length} Soal</div>
                    </td>
                    <td className="p-4 text-sm font-medium">
                      <div className="font-bold text-black whitespace-nowrap">
                        {new Date(exam.date).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                      </div>
                      <div className="text-xs opacity-60 mt-1">
                        {formatTime(exam.startTime)} - {formatTime(exam.endTime)}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="font-mono font-bold bg-black text-white px-2 py-1 rounded text-sm tracking-widest">{exam.token}</span>
                    </td>
                    <td className="p-4">
                      <Badge variant={exam.status === 'DIBUKA' ? 'success' : exam.status === 'DITUTUP' ? 'danger' : 'default'}>
                        {exam.status}
                      </Badge>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex justify-end gap-2">
                         {exam.status === 'DIBUKA' && (
                             <Button 
                              size="icon" 
                              variant="primary" 
                              className="w-8 h-8 animate-pulse"
                              onClick={() => handleLiveMonitor(exam)}
                              title="Live Monitor - Pantau aktivitas siswa secara real-time"
                            >
                              <Activity className="w-4 h-4" />
                            </Button>
                         )}
                         <Button 
                          size="icon" 
                          variant="outline" 
                          className="w-8 h-8"
                          onClick={() => handleViewResults(exam)}
                          title="Lihat Hasil - Tampilkan hasil ujian dan nilai siswa"
                        >
                          <BarChart3 className="w-4 h-4" />
                        </Button>
                         <Button 
                          size="icon" 
                          variant="outline" 
                          className="w-8 h-8"
                          onClick={() => handleManageQuestions(exam)}
                          title="Kelola Soal - Tambah, edit, atau hapus soal ujian"
                        >
                          <FileText className="w-4 h-4" />
                        </Button>
                        <Button 
                          size="icon" 
                          variant="outline"
                          className="w-8 h-8" 
                          onClick={() => handleEdit(exam)}
                          title="Edit Info - Ubah informasi ujian (judul, waktu, token, dll)"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button 
                          size="icon" 
                          variant="outline"
                          className={`w-8 h-8 ${exam.status === 'DIBUKA' ? 'bg-green-100' : ''}`}
                          onClick={() => toggleExamStatus(exam.id)}
                          title={exam.status === 'DIBUKA' ? 'Tutup Ujian - Tutup akses siswa ke ujian ini' : 'Buka Ujian - Buka akses siswa ke ujian ini'}
                        >
                          {exam.status === 'DIBUKA' ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 opacity-50" />}
                        </Button>
                         <Button 
                          size="icon" 
                          variant="destructive"
                          className="w-8 h-8" 
                          onClick={() => handleDelete(exam.id)}
                          title="Hapus Ujian - Hapus ujian ini secara permanen (tidak bisa dikembalikan)"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => {
          setShowDeleteConfirm(false);
          setExamToDelete(null);
        }}
        onConfirm={confirmDelete}
        title="Hapus Ujian?"
        message="Yakin hapus ujian ini? Data tidak bisa dikembalikan."
        variant="danger"
        confirmText="Ya, Hapus"
        cancelText="Batal"
      />

      {/* Reset Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={confirmReset}
        title="⚠️ BAHAYA: Reset Sistem"
        message="Ini akan menghapus semua data ujian, soal, dan nilai siswa yang tersimpan di database. Lanjutkan?"
        variant="danger"
        confirmText="Ya, Reset"
        cancelText="Batal"
      />
    </div>
  );
};
