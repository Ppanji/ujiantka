import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Button, Card, Badge, DialogOverlay, Textarea, Toast, AlertDialog } from '../ui/brutalist';
import { 
  Timer, CheckCircle, ChevronLeft, ChevronRight, Save, BookOpen, 
  Flag, AlertTriangle, ShieldAlert, Maximize, Menu, X, ZoomIn, 
  Type, ArrowUp, ArrowDown, LayoutGrid 
} from 'lucide-react';
import { Question } from '../../types';

// Wrapper for shuffled data handling
interface ShuffledOption {
  originalIndex: number;
  text: string;
}

interface ProcessedQuestion extends Question {
  _shuffledOptions?: ShuffledOption[];
}

const MAX_VIOLATIONS = 3;
const MATCHING_COLORS = ['#E0F2F1', '#FFF3E0', '#F3E5F5', '#E3F2FD', '#FBE9E7'];

export const ExamRoom: React.FC = () => {
  const { activeExamId, exams, exitExam, submitExam, noiseLevel, updateStudentProgress } = useApp();
  const exam = exams.find(e => e.id === activeExamId);
  
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [markedForReview, setMarkedForReview] = useState<Set<string>>(new Set()); 
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);

  // --- UI STATE ---
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [isPassageOpen, setIsPassageOpen] = useState(false); // Mobile Passage Toggle
  const [fontSize, setFontSize] = useState<'text-sm' | 'text-base' | 'text-lg'>('text-base');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string>('');
  const [showToast, setShowToast] = useState(false);
  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState({ title: '', message: '' });
  
  // Matching Game State
  const [activeMatchLeft, setActiveMatchLeft] = useState<number | null>(null);

  // --- ANTI CHEAT STATES ---
  const [isExamLocked, setIsExamLocked] = useState(true);
  const [violationCount, setViolationCount] = useState(0);
  const [isBlurred, setIsBlurred] = useState(false);
  const [showViolationModal, setShowViolationModal] = useState(false);
  const [violationMsg, setViolationMsg] = useState('');

  // REF FOR TYPING STATUS (To Prevent False Positive Anti-Cheat on Mobile)
  const isTypingRef = useRef(false);

  // MEMOIZED SHUFFLING LOGIC
  const processedQuestions: ProcessedQuestion[] = useMemo(() => {
    if (!exam) return [];
    
    let qs: ProcessedQuestion[] = [...exam.questions];
    if (exam.randomizeQuestions) {
        qs = qs.sort(() => Math.random() - 0.5);
    }
    if (exam.randomizeOptions) {
        qs = qs.map(q => {
            if (q.type === 'PILIHAN_GANDA' && q.options) {
                const optionsWithIndices = q.options.map((text, idx) => ({
                    originalIndex: idx,
                    text: text
                }));
                const shuffledOpts = optionsWithIndices.sort(() => Math.random() - 0.5);
                return { ...q, _shuffledOptions: shuffledOpts };
            }
            return q;
        });
    }
    return qs;
  }, [exam?.id, exam?.randomizeQuestions, exam?.randomizeOptions]);

  // --- ANTI CHEAT LOGIC ---
  const handleViolation = (reason: string) => {
      if (!hasStarted) return;
      setViolationCount(prev => {
          const newCount = prev + 1;
          setViolationMsg(reason);
          setShowViolationModal(true);
          if (newCount > MAX_VIOLATIONS) {
              setAlertMessage({ 
                title: 'DISKUALIFIKASI', 
                message: 'KAMU DI-DISKUALIFIKASI KARENA TERLALU BANYAK PELANGGARAN! JAWABAN DIKIRIM PAKSA.' 
              });
              setShowAlert(true);
              submitExam(exam!.id, answers, newCount);
          } else {
             const filledCount = Object.keys(answers).length;
             const total = exam!.questions.length;
             updateStudentProgress(exam!.id, filledCount, total, newCount);
          }
          return newCount;
      });
  };

  // 1. TRACK TYPING FOCUS GLOBAL
  useEffect(() => {
    const handleFocusIn = (e: Event) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        isTypingRef.current = true;
      }
    };
    const handleFocusOut = () => {
        // Small delay to allow focus transfer or keyboard close
        setTimeout(() => {
            const active = document.activeElement;
            if (!active || (active.tagName !== 'INPUT' && active.tagName !== 'TEXTAREA')) {
                isTypingRef.current = false;
            }
        }, 100);
    };
    
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    return () => {
        document.removeEventListener('focusin', handleFocusIn);
        document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  // 2. ANTI CHEAT EVENT LISTENERS
  useEffect(() => {
    if (!hasStarted) return;
    history.pushState(null, '', location.href);
    const onPopState = () => history.pushState(null, '', location.href);
    window.addEventListener('popstate', onPopState);

    const onVisibilityChange = () => {
        if (document.hidden) handleViolation("Terdeteksi pindah tab atau minimize browser!");
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const onBlur = () => {
        // IGNORE BLUR IF TYPING (Mobile Keyboard Overlay often triggers window blur)
        if (isTypingRef.current) return;
        setIsBlurred(true);
    };
    
    const onFocus = () => setIsBlurred(false);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);

    const onContextMenu = (e: MouseEvent) => { e.preventDefault(); return false; };
    document.addEventListener("contextmenu", onContextMenu);

    const onFullscreenChange = () => {
        if (!document.fullscreenElement) {
             // IGNORE FULLSCREEN EXIT IF TYPING (Mobile Keyboard forces exit on some browsers)
             if (isTypingRef.current) return;
             handleViolation("Keluar dari mode layar penuh!");
        }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);

    return () => {
        window.removeEventListener('popstate', onPopState);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        window.removeEventListener("blur", onBlur);
        window.removeEventListener("focus", onFocus);
        document.removeEventListener("contextmenu", onContextMenu);
        document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [hasStarted, answers]);

  const startExam = async () => {
    try { await document.documentElement.requestFullscreen(); } catch (e) { console.warn("FS denied", e); }
    setIsExamLocked(false);
    setHasStarted(true);
    setTimeLeft(exam!.durationMinutes * 60);
  };

  // Countdown
  useEffect(() => {
    if (timeLeft <= 0 && hasStarted) return;
    const interval = setInterval(() => setTimeLeft(prev => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(interval);
  }, [timeLeft, hasStarted]);

  // Auto-submit
  useEffect(() => {
    if (hasStarted && timeLeft === 0 && exam) {
       const timeout = setTimeout(() => {
         setAlertMessage({ 
           title: 'Waktu Habis', 
           message: 'Waktu Habis! Jawaban otomatis dikirim.' 
         });
         setShowAlert(true);
         submitExam(exam.id, answers, violationCount);
       }, 500);
       return () => clearTimeout(timeout);
    }
  }, [timeLeft, hasStarted, exam, answers, submitExam, violationCount]);

  // Sync Progress
  useEffect(() => {
    if (exam && hasStarted) {
        const filledCount = Object.keys(answers).length;
        const total = exam.questions.length;
        updateStudentProgress(exam.id, filledCount, total, violationCount);
    }
  }, [answers, exam, hasStarted, updateStudentProgress, violationCount]);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
  };

  const handleAnswerChange = (val: string) => {
    if (!exam || !currentQuestion) return;
    setAnswers(prev => ({ ...prev, [currentQuestion.id]: val }));
    triggerToast("Jawaban Tersimpan");
  };

  const handleMatchingTap = (type: 'left' | 'right', indexOrVal: number | string) => {
    if (!currentQuestion) return;
    const qId = currentQuestion.id;
    let currentMatch: Record<string, string> = {};
    try { currentMatch = JSON.parse(answers[qId] || '{}'); } catch(e) {}

    if (type === 'left') {
        setActiveMatchLeft(indexOrVal as number);
    } else {
        if (activeMatchLeft !== null) {
            currentMatch[activeMatchLeft] = indexOrVal as string;
            setAnswers(prev => ({ ...prev, [qId]: JSON.stringify(currentMatch) }));
            setActiveMatchLeft(null);
            triggerToast("Pasangan Terhubung!");
        } else {
            // Shake or warn user to select left first?
        }
    }
  };

  const handleUnmatch = (leftIndex: number) => {
    if (!currentQuestion) return;
    const qId = currentQuestion.id;
    let currentMatch: Record<string, string> = {};
    try { currentMatch = JSON.parse(answers[qId] || '{}'); } catch(e) {}
    
    if (currentMatch[leftIndex]) {
        delete currentMatch[leftIndex];
        setAnswers(prev => ({ ...prev, [qId]: JSON.stringify(currentMatch) }));
        triggerToast("Pasangan Dilepas");
    }
  };

  const toggleMarkForReview = () => {
    if (!currentQuestion) return;
    const qId = currentQuestion.id;
    setMarkedForReview(prev => {
        const newSet = new Set(prev);
        if (newSet.has(qId)) newSet.delete(qId);
        else newSet.add(qId);
        return newSet;
    });
  };

  const changeFontSize = () => {
      setFontSize(prev => prev === 'text-sm' ? 'text-base' : prev === 'text-base' ? 'text-lg' : 'text-sm');
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Derived Data
  const currentQuestion = processedQuestions[currentQuestionIndex];
  
  // Shuffle Matching Options Memoized
  const shuffledRightOptions = useMemo(() => {
    if (currentQuestion?.type === 'MENJODOHKAN' && currentQuestion?.matchingPairs) {
        return [...currentQuestion.matchingPairs.map(p => p.right)].sort(() => Math.random() - 0.5);
    }
    return [];
  }, [currentQuestion?.id, currentQuestion?.type, currentQuestion?.matchingPairs]);

  // Loading state jika exam belum ter-load
  if (!exam) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FDFDF7]">
        <Card className="p-8 border-4 border-black shadow-[8px_8px_0px_0px_#000]">
          <div className="text-center">
            <div className="inline-block animate-spin mb-4">
              <BookOpen className="w-12 h-12 text-[#4F46E5]" />
            </div>
            <p className="font-black text-xl mb-2">Memuat Ujian...</p>
            <p className="font-bold text-sm text-gray-600 mb-4">Mohon tunggu sebentar</p>
            <Button variant="outline" onClick={exitExam}>Batal</Button>
          </div>
        </Card>
      </div>
    );
  }

  // --- RENDER LOCK SCREEN ---
  if (isExamLocked) {
      return (
          <div className="fixed inset-0 z-50 bg-[#4F46E5] flex items-center justify-center p-4">
              <Card className="max-w-md w-full text-center space-y-6 animate-in zoom-in">
                  <ShieldAlert className="w-16 h-16 mx-auto text-black" />
                  <div>
                      <h1 className="text-2xl font-black uppercase mb-2">Mode Ujian Aman</h1>
                      <p className="text-sm font-medium opacity-80 mb-4">Sistem anti-curang aktif. HP kamu dipantau.</p>
                      <ul className="text-left text-sm font-bold bg-gray-100 p-4 border-2 border-black space-y-2 mb-4">
                          <li>🚫 Pindah Tab / Minimize Browser</li>
                          <li>🚫 Split Screen / Floating Apps</li>
                          <li>🚫 Keluar Mode Fullscreen</li>
                      </ul>
                      <Badge variant="danger" className="text-sm">Maksimal 3x Pelanggaran = AUTO KICK</Badge>
                  </div>
                  <Button variant="secondary" size="lg" className="w-full py-4 text-lg" onClick={startExam}>
                      <Maximize className="w-5 h-5 mr-2" /> MASUK FULLSCREEN & MULAI
                  </Button>
              </Card>
          </div>
      );
  }

  if (!currentQuestion) return <div className="p-10 text-center">Loading...</div>;

  const isLastQuestion = currentQuestionIndex === processedQuestions.length - 1;
  const timeCritical = timeLeft < 300; 
  const hasPassage = !!currentQuestion.passage;

  // Confirmation Stats
  const answeredCount = Object.keys(answers).length;
  const markedCount = markedForReview.size;
  const totalQuestions = processedQuestions.length;
  const emptyCount = totalQuestions - answeredCount;

  // Border Color based on Status (Safe Exam Visual)
  const safeBorderColor = violationCount > 0 ? 'border-red-500' : 'border-black';

  return (
    <div className={`min-h-screen pb-20 bg-[#FDFDF7] border-x-4 ${safeBorderColor} ${isBlurred ? 'blur-sm select-none pointer-events-none' : ''}`}>
      
      {/* --- GLOBAL OVERLAYS --- */}
      {isBlurred && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 text-white p-6 text-center">
              <div className="animate-pulse">
                  <h1 className="text-4xl font-black mb-4">DILARANG MEMBUKA APLIKASI LAIN!</h1>
                  <p className="text-xl font-bold">Kembali ke ujian sekarang atau kena penalti.</p>
              </div>
          </div>
      )}

      {/* Lightbox */}
      {lightboxImage && (
          <div className="fixed inset-0 z-[70] bg-black/95 flex items-center justify-center p-4 cursor-zoom-out" onClick={() => setLightboxImage(null)}>
              <img src={lightboxImage} className="max-w-full max-h-full object-contain" />
              <div className="absolute top-4 right-4 text-white font-bold text-sm bg-black px-3 py-1 border border-white">
                 Klik bebas untuk tutup
              </div>
          </div>
      )}

      {/* Toast */}
      <Toast message={toastMsg} isVisible={showToast} />

      {/* Violation Modal */}
      <DialogOverlay isOpen={showViolationModal} onClose={() => setShowViolationModal(false)}>
         <div className="text-center">
             <AlertTriangle className="w-12 h-12 text-red-600 mx-auto mb-2" />
             <h3 className="text-2xl font-black text-red-600 mb-1">PELANGGARAN!</h3>
             <p className="font-bold text-lg mb-4">{violationMsg}</p>
             <div className="bg-black text-white p-3 font-mono text-xl font-bold mb-4">
                NYAWA TERSISA: {Math.max(0, MAX_VIOLATIONS - violationCount)} / {MAX_VIOLATIONS}
             </div>
             <Button variant="destructive" className="w-full" onClick={() => setShowViolationModal(false)}>SAYA PAHAM & LANJUT</Button>
         </div>
      </DialogOverlay>

      {/* --- HEADER --- */}
      <div className={`sticky top-0 z-30 border-b-2 border-black p-3 flex justify-between items-center transition-colors shadow-md ${timeCritical ? 'bg-[#FF6B6B] text-white' : 'bg-[#FDFDF7] text-black'}`}>
        <div className="flex items-center gap-3">
             <Button variant="ghost" size="icon" className="border-2 border-black" onClick={() => setIsNavOpen(true)}>
                 <LayoutGrid className="w-5 h-5" />
             </Button>
             <div className="hidden md:block">
                <h1 className="font-black text-lg truncate max-w-[200px]">{exam.title}</h1>
             </div>
             <div className="md:hidden font-black text-xl">
                 No. {currentQuestionIndex + 1}
             </div>
        </div>
        
        <div className="flex items-center gap-2">
            {/* Font Resizer */}
            <Button variant="ghost" size="icon" onClick={changeFontSize} className="hidden sm:flex border-black" title="Ubah Ukuran Font">
                <Type className="w-5 h-5" />
            </Button>

            {/* Passage Toggle (Mobile) */}
            {hasPassage && (
                <Button 
                    variant={isPassageOpen ? 'primary' : 'outline'} 
                    size="sm" 
                    className="lg:hidden flex items-center gap-1 border-black"
                    onClick={() => setIsPassageOpen(!isPassageOpen)}
                >
                    <BookOpen className="w-4 h-4" /> <span className="text-xs">Bacaan</span>
                </Button>
            )}

            <div className={`flex items-center gap-2 px-3 py-1.5 border-2 border-black font-black text-lg shadow-[2px_2px_0px_0px_rgba(0,0,0,0.5)] ${timeCritical ? 'bg-white text-[#FF6B6B]' : 'bg-[#FFD43B] text-black'}`}>
                <Timer className="w-5 h-5" />
                <span>{formatTime(timeLeft)}</span>
            </div>
        </div>
      </div>

      {/* --- DRAWER NAVIGATION (SLIDE OVER) --- */}
      <div className={`fixed inset-0 z-50 transition-all duration-300 ${isNavOpen ? 'visible' : 'invisible'}`}>
          <div className={`absolute inset-0 bg-black/50 transition-opacity ${isNavOpen ? 'opacity-100' : 'opacity-0'}`} onClick={() => setIsNavOpen(false)} />
          <div className={`absolute top-0 bottom-0 left-0 w-80 bg-white border-r-4 border-black transform transition-transform duration-300 flex flex-col ${isNavOpen ? 'translate-x-0' : '-translate-x-full'}`}>
              <div className="p-4 border-b-2 border-black flex justify-between items-center bg-yellow-400">
                  <h2 className="font-black text-xl uppercase">Daftar Soal</h2>
                  <Button variant="ghost" size="icon" onClick={() => setIsNavOpen(false)}><X className="w-6 h-6" /></Button>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                  <div className="grid grid-cols-5 gap-2">
                      {processedQuestions.map((q, idx) => {
                          const isCurrent = currentQuestionIndex === idx;
                          const isMarked = markedForReview.has(q.id);
                          const isAnswered = !!answers[q.id];
                          let btnClass = 'bg-white hover:bg-gray-100'; 
                          if (isMarked) btnClass = 'bg-[#FFD43B] text-black'; 
                          else if (isAnswered) btnClass = 'bg-[#51CF66] text-black'; 
                          if (isCurrent) btnClass = 'bg-black text-white ring-2 ring-offset-1 ring-black';

                          return (
                              <button
                                key={q.id}
                                onClick={() => { setCurrentQuestionIndex(idx); setIsNavOpen(false); }}
                                className={`aspect-square border-2 border-black font-bold flex items-center justify-center text-sm transition-all ${btnClass}`}
                              >
                                {idx + 1}
                              </button>
                          );
                      })}
                  </div>
                  
                  {/* Legend */}
                  <div className="mt-8 space-y-2 text-xs font-bold uppercase opacity-80">
                      <div className="flex items-center gap-2"><div className="w-4 h-4 border border-black bg-black"></div> Sedang Dikerjakan</div>
                      <div className="flex items-center gap-2"><div className="w-4 h-4 border border-black bg-[#51CF66]"></div> Sudah Dijawab</div>
                      <div className="flex items-center gap-2"><div className="w-4 h-4 border border-black bg-[#FFD43B]"></div> Ragu-ragu</div>
                      <div className="flex items-center gap-2"><div className="w-4 h-4 border border-black bg-white"></div> Belum Dijawab</div>
                  </div>
              </div>
          </div>
      </div>

      {/* --- MAIN CONTENT --- */}
      <div className={`container mx-auto p-4 ${hasPassage ? 'lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start' : 'max-w-3xl'}`}>
        
        {/* PASSAGE COLUMN (Desktop: Sticky Left, Mobile: Bottom Sheet) */}
        {hasPassage && (
            <div className={`
                ${isPassageOpen ? 'fixed inset-x-0 bottom-0 z-40 h-[60vh] rounded-t-2xl shadow-[0px_-4px_20px_rgba(0,0,0,0.2)] lg:static lg:h-auto lg:rounded-none lg:shadow-none lg:inset-auto' : 'hidden lg:block'}
                bg-[#FFFCEB] border-t-4 border-black lg:border-2 lg:sticky lg:top-20 transition-transform duration-300 animate-in slide-in-from-bottom
            `}>
                <div className="p-4 h-full flex flex-col">
                    <div className="flex justify-between items-center mb-2 border-b-2 border-black/10 pb-2">
                        <div className="flex items-center gap-2">
                            <BookOpen className="w-5 h-5" />
                            <h3 className="font-black text-lg">WACANA</h3>
                        </div>
                        <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setIsPassageOpen(false)}><X /></Button>
                    </div>
                    <div 
                        className={`flex-1 overflow-y-auto ${fontSize} font-medium leading-relaxed [&>ul]:list-disc [&>ul]:pl-5 [&>ol]:list-decimal [&>ol]:pl-5`}
                        dangerouslySetInnerHTML={{ __html: currentQuestion.passage! }}
                    />
                </div>
            </div>
        )}

        {/* QUESTION AREA */}
        <Card className="min-h-[400px] flex flex-col justify-between relative animate-in fade-in">
             {/* Ragu-ragu Toggle */}
             <div className="absolute top-0 right-0 z-10 p-2">
                 <label className="flex items-center gap-2 cursor-pointer bg-white border-2 border-black px-2 py-1 shadow-[2px_2px_0px_0px_#000] hover:bg-yellow-50 active:translate-y-1 active:shadow-none transition-all">
                    <input 
                        type="checkbox" 
                        checked={markedForReview.has(currentQuestion.id)} 
                        onChange={toggleMarkForReview}
                        className="hidden"
                    />
                    <Flag className={`w-4 h-4 ${markedForReview.has(currentQuestion.id) ? 'fill-black text-black' : 'text-gray-400'}`} />
                    <span className="text-xs font-bold uppercase select-none">Ragu</span>
                 </label>
              </div>

              <div>
                <div className="mb-4 pr-20">
                    <Badge variant="default" className="text-sm">Soal No. {currentQuestionIndex + 1}</Badge>
                </div>

                {currentQuestion.imageUrl && (
                    <div className="mb-6 group relative cursor-zoom-in inline-block" onClick={() => setLightboxImage(currentQuestion.imageUrl!)}>
                        <img 
                            src={currentQuestion.imageUrl} 
                            alt="Visual Soal" 
                            className="max-h-[250px] w-auto border-2 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,0.1)] transition-transform group-hover:scale-[1.02]"
                        />
                        <div className="absolute bottom-2 right-2 bg-black text-white p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <ZoomIn className="w-4 h-4" />
                        </div>
                    </div>
                )}
                
                <p className={`${fontSize} font-bold mb-6 leading-relaxed whitespace-pre-line`}>
                  {currentQuestion.text}
                </p>

                {/* --- ANSWER INPUTS --- */}
                <div className="space-y-4">
                  
                  {/* TYPE: PILIHAN GANDA */}
                  {currentQuestion.type === 'PILIHAN_GANDA' && (
                    <div className="grid gap-3">
                      {(currentQuestion._shuffledOptions || currentQuestion.options || []).map((item, idx) => {
                        const isShuffled = !!currentQuestion._shuffledOptions;
                        const text = isShuffled ? (item as ShuffledOption).text : (item as string);
                        const originalIndexVal = isShuffled ? (item as ShuffledOption).originalIndex.toString() : idx.toString();
                        const isSelected = answers[currentQuestion.id] === originalIndexVal;

                        return (
                            <div 
                                key={idx} 
                                onClick={() => handleAnswerChange(originalIndexVal)}
                                className={`
                                    flex items-start gap-3 p-4 border-2 border-black cursor-pointer transition-all active:scale-[0.98]
                                    ${isSelected ? 'bg-[#C3FAE8] shadow-[4px_4px_0px_0px_#000]' : 'bg-white hover:bg-gray-50'}
                                `}
                            >
                                <div className={`w-6 h-6 mt-0.5 border-2 border-black rounded-full flex items-center justify-center shrink-0 ${isSelected ? 'bg-black text-white' : 'bg-white'}`}>
                                    {isSelected && <div className="w-2 h-2 bg-white rounded-full" />}
                                </div>
                                <span className={`${fontSize} font-medium leading-snug`}>
                                    <span className="font-bold mr-2">{String.fromCharCode(65 + idx)}.</span>{text}
                                </span>
                            </div>
                        );
                      })}
                    </div>
                  )}

                  {/* TYPE: BENAR SALAH */}
                  {currentQuestion.type === 'BENAR_SALAH' && (
                    <div className="flex flex-col sm:flex-row gap-4">
                      <button 
                        onClick={() => handleAnswerChange('true')}
                        className={`flex-1 p-6 border-2 border-black font-black text-xl transition-all shadow-[4px_4px_0px_0px_#000] active:shadow-none active:translate-x-1 active:translate-y-1 ${
                          answers[currentQuestion.id] === 'true' ? 'bg-[#51CF66] text-black' : 'bg-white hover:bg-gray-50'
                        }`}
                      >
                        BENAR ✅
                      </button>
                      <button 
                        onClick={() => handleAnswerChange('false')}
                        className={`flex-1 p-6 border-2 border-black font-black text-xl transition-all shadow-[4px_4px_0px_0px_#000] active:shadow-none active:translate-x-1 active:translate-y-1 ${
                          answers[currentQuestion.id] === 'false' ? 'bg-[#FF6B6B] text-white' : 'bg-white hover:bg-gray-50'
                        }`}
                      >
                        SALAH ❌
                      </button>
                    </div>
                  )}

                  {/* TYPE: MENJODOHKAN (TAP MATCHING) */}
                  {currentQuestion.type === 'MENJODOHKAN' && currentQuestion.matchingPairs && (
                    <div className="bg-gray-50 p-4 border-2 border-black/10">
                      <p className="text-sm font-bold opacity-60 mb-4 text-center">Tap Item Kiri lalu Tap Pasangan di Kanan</p>
                      
                      <div className="grid grid-cols-2 gap-4 md:gap-8">
                          {/* Left Column */}
                          <div className="space-y-3">
                              {currentQuestion.matchingPairs.map((pair, idx) => {
                                  const isActive = activeMatchLeft === idx;
                                  let currentMatch: Record<string, string> = {};
                                  try { currentMatch = JSON.parse(answers[currentQuestion.id] || '{}'); } catch(e) {}
                                  const isMatched = currentMatch[idx] !== undefined;
                                  const color = isMatched ? MATCHING_COLORS[idx % MATCHING_COLORS.length] : 'white';

                                  return (
                                      <div 
                                        key={`left-${idx}`}
                                        onClick={() => handleMatchingTap('left', idx)}
                                        className={`
                                            p-3 border-2 border-black font-bold text-sm cursor-pointer transition-all min-h-[60px] flex items-center shadow-[2px_2px_0px_0px_#000]
                                            ${isActive ? 'ring-2 ring-black ring-offset-2 bg-yellow-200' : ''}
                                        `}
                                        style={{ backgroundColor: isActive ? '#fef08a' : color }}
                                      >
                                          {pair.left}
                                      </div>
                                  );
                              })}
                          </div>

                          {/* Right Column */}
                          <div className="space-y-3">
                              {shuffledRightOptions.map((opt, rIdx) => {
                                  let currentMatch: Record<string, string> = {};
                                  try { currentMatch = JSON.parse(answers[currentQuestion.id] || '{}'); } catch(e) {}
                                  
                                  // Find which left index is matched to this right value
                                  const matchedLeftIndexStr = Object.keys(currentMatch).find(key => currentMatch[key] === opt);
                                  const isMatched = matchedLeftIndexStr !== undefined;
                                  const matchedLeftIndex = isMatched ? parseInt(matchedLeftIndexStr!) : -1;
                                  const color = isMatched ? MATCHING_COLORS[matchedLeftIndex % MATCHING_COLORS.length] : 'white';

                                  return (
                                      <div 
                                        key={`right-${rIdx}`}
                                        onClick={() => handleMatchingTap('right', opt)}
                                        className={`
                                            p-3 border-2 border-black text-sm cursor-pointer transition-all min-h-[60px] flex items-center justify-between shadow-[2px_2px_0px_0px_#000]
                                        `}
                                        style={{ backgroundColor: color }}
                                      >
                                          <span className="font-medium">{opt}</span>
                                          {isMatched && (
                                              <button onClick={(e) => { e.stopPropagation(); handleUnmatch(matchedLeftIndex); }} className="ml-2">
                                                  <X className="w-4 h-4 text-red-500" />
                                              </button>
                                          )}
                                      </div>
                                  );
                              })}
                          </div>
                      </div>
                    </div>
                  )}

                  {/* TYPE: ISIAN SINGKAT */}
                  {currentQuestion.type === 'ISIAN_SINGKAT' && (
                    <div className="bg-white p-2">
                        <input 
                        type="text" 
                        className="w-full text-xl font-bold border-b-4 border-black bg-transparent px-2 py-2 focus:outline-none focus:border-[#4F46E5] placeholder:italic"
                        placeholder="Ketik jawaban singkat..."
                        value={answers[currentQuestion.id] || ''}
                        onChange={(e) => handleAnswerChange(e.target.value)}
                        />
                    </div>
                  )}

                  {/* TYPE: URAIAN */}
                  {currentQuestion.type === 'URAIAN' && (
                    <Textarea 
                      rows={8}
                      placeholder="Jelaskan jawabanmu secara detail..."
                      className="text-lg leading-relaxed"
                      value={answers[currentQuestion.id] || ''}
                      onChange={(e) => handleAnswerChange(e.target.value)}
                    />
                  )}
                </div>
              </div>
        </Card>
      </div>

       {/* --- FOOTER ACTION BAR --- */}
       <div className="fixed bottom-0 left-0 right-0 bg-white border-t-4 border-black p-4 flex justify-between items-center z-30 shadow-[0px_-4px_10px_rgba(0,0,0,0.1)]">
        <Button variant="ghost" size="sm" className="hidden md:flex items-center gap-2 opacity-50 select-none">
            <Save className="w-4 h-4" /> Auto-Saved
        </Button>

        <div className="flex gap-3 w-full md:w-auto justify-between md:justify-end">
             <Button variant="outline" onClick={() => setCurrentQuestionIndex(prev => Math.max(0, prev - 1))} disabled={currentQuestionIndex === 0} className="flex-1 md:flex-none">
                <ChevronLeft className="w-5 h-5 mr-1" /> Prev
             </Button>
             
             {isLastQuestion ? (
                 <Button variant="primary" className="flex-1 md:flex-none px-6" onClick={() => setShowConfirmSubmit(true)}>
                    Selesai <CheckCircle className="ml-2 w-5 h-5" />
                 </Button>
             ) : (
                 <Button variant="secondary" className="flex-1 md:flex-none px-6" onClick={() => setCurrentQuestionIndex(prev => Math.min(processedQuestions.length - 1, prev + 1))}>
                    Next <ChevronRight className="ml-2 w-5 h-5" />
                 </Button>
             )}
        </div>
      </div>

      {/* --- CONFIRMATION MODAL --- */}
      <DialogOverlay isOpen={showConfirmSubmit} onClose={() => setShowConfirmSubmit(false)}>
        <h3 className="text-xl font-black mb-4 flex items-center gap-2">
            <CheckCircle className="w-6 h-6" /> Konfirmasi Selesai
        </h3>
        
        <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="bg-[#E0F2F1] p-2 border-2 border-black text-center">
                <span className="block text-2xl font-black">{answeredCount}/{totalQuestions}</span>
                <span className="text-xs font-bold uppercase opacity-60">Terjawab</span>
            </div>
            <div className={`p-2 border-2 border-black text-center ${markedCount > 0 ? 'bg-[#FFD43B]' : 'bg-gray-100'}`}>
                <span className="block text-2xl font-black">{markedCount}</span>
                <span className="text-xs font-bold uppercase opacity-60">Ragu-ragu</span>
            </div>
            {emptyCount > 0 && (
                <div className="col-span-2 bg-[#FF6B6B] text-white p-2 border-2 border-black text-center animate-pulse">
                    <span className="block text-xl font-black flex items-center justify-center gap-2">
                        <AlertTriangle className="w-5 h-5" /> {emptyCount} KOSONG
                    </span>
                    <span className="text-xs font-bold uppercase">Wajib diisi semua? Cek guru.</span>
                </div>
            )}
        </div>

        <p className="mb-6 font-medium text-gray-600">
            {emptyCount > 0 
                ? "Masih ada soal yang kosong nih. Yakin mau nyerah?" 
                : "Udah yakin banget sama jawabannya? Ga mau cek lagi?"}
        </p>

        <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setShowConfirmSubmit(false)}>Cek Lagi</Button>
            <Button variant="primary" onClick={() => submitExam(exam.id, answers, violationCount)}>Ya, Kirim!</Button>
        </div>
      </DialogOverlay>

      <AlertDialog
        isOpen={showAlert}
        onClose={() => setShowAlert(false)}
        title={alertMessage.title}
        message={alertMessage.message}
        variant={alertMessage.title === 'DISKUALIFIKASI' ? 'error' : 'warning'}
      />
    </div>
  );
};