
import React, { useState, useRef } from 'react';
import { Exam, Question, QuestionType } from '../../types';
import { Button, Input, Textarea, Card, Badge, ConfirmDialog, AlertDialog } from '../ui/brutalist';
import { RichTextEditor } from '../ui/RichTextEditor';
import { Plus, Trash2, ArrowLeft, X, BookOpen, Edit, Image as ImageIcon, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';

interface QuestionManagerProps {
  exam: Exam;
  onUpdateExam: (exam: Exam) => void;
  onBack: () => void;
}

export const QuestionManager: React.FC<QuestionManagerProps> = ({ exam, onUpdateExam, onBack }) => {
  const [questions, setQuestions] = useState<Question[]>(exam.questions);
  const [isAdding, setIsAdding] = useState(false);
  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [questionToDelete, setQuestionToDelete] = useState<string | null>(null);
  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState({ title: '', message: '', variant: 'warning' as 'info' | 'warning' | 'error' | 'success' });
  
  // New Question State
  const [newQType, setNewQType] = useState<QuestionType>('PILIHAN_GANDA');
  const [newQText, setNewQText] = useState('');
  const [newQImage, setNewQImage] = useState(''); // URL gambar
  const [newQPassage, setNewQPassage] = useState(''); // State for Passage
  const [showPassageInput, setShowPassageInput] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Multiple Choice State
  const [newQOptions, setNewQOptions] = useState<string[]>(['', '', '', '']); 
  const [newQCorrect, setNewQCorrect] = useState('0'); 

  // True/False State
  const [newQTrueFalse, setNewQTrueFalse] = useState<'true' | 'false'>('true');

  // Short Answer State
  const [newQShortAnswerKey, setNewQShortAnswerKey] = useState('');

  // Matching State
  const [newMatchingPairs, setNewMatchingPairs] = useState<{left: string, right: string}[]>([{left: '', right: ''}, {left: '', right: ''}]);

  const resetForm = () => {
    setNewQText('');
    setNewQImage('');
    setNewQPassage('');
    setShowPassageInput(false);
    setNewQOptions(['', '', '', '']);
    setNewQCorrect('0');
    setNewQTrueFalse('true');
    setNewQShortAnswerKey('');
    setNewMatchingPairs([{left: '', right: ''}, {left: '', right: ''}]);
    setNewQType('PILIHAN_GANDA');
    setEditingQId(null);
    setIsAdding(false);
    setIsUploading(false);
  };

  const handleEditClick = (q: Question) => {
    // 1. Set basic info
    setEditingQId(q.id);
    setIsAdding(true); // Open form
    setNewQType(q.type);
    setNewQText(q.text);
    setNewQImage(q.imageUrl || '');

    // 2. Set Passage
    if (q.passage) {
      setShowPassageInput(true);
      setNewQPassage(q.passage);
    } else {
      setShowPassageInput(false);
      setNewQPassage('');
    }

    // 3. Set Specific Type Data
    if (q.type === 'PILIHAN_GANDA') {
      setNewQOptions(q.options || ['', '', '', '']);
      setNewQCorrect(q.correctKey || '0');
    } else if (q.type === 'BENAR_SALAH') {
      setNewQTrueFalse((q.correctKey as 'true' | 'false') || 'true');
    } else if (q.type === 'ISIAN_SINGKAT') {
      setNewQShortAnswerKey(q.correctKey || '');
    } else if (q.type === 'MENJODOHKAN') {
      setNewMatchingPairs(q.matchingPairs || [{left: '', right: ''}, {left: '', right: ''}]);
    }
    
    // Scroll to form (optional, simplified)
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  };

  const handleSaveQuestion = () => {
    const questionData: Question = {
      id: editingQId ? editingQId : `q-${Date.now()}`, // Use existing ID if editing
      text: newQText,
      imageUrl: newQImage,
      type: newQType,
      passage: showPassageInput && newQPassage.trim() ? newQPassage : undefined,
      options: newQType === 'PILIHAN_GANDA' ? newQOptions : undefined,
      matchingPairs: newQType === 'MENJODOHKAN' ? newMatchingPairs : undefined,
      correctKey: 
        newQType === 'PILIHAN_GANDA' ? newQCorrect : 
        newQType === 'BENAR_SALAH' ? newQTrueFalse : 
        newQType === 'ISIAN_SINGKAT' ? newQShortAnswerKey :
        undefined
    };

    let updatedQuestions: Question[];

    if (editingQId) {
      // Update existing
      updatedQuestions = questions.map(q => q.id === editingQId ? questionData : q);
    } else {
      // Add new
      updatedQuestions = [...questions, questionData];
    }

    setQuestions(updatedQuestions);
    onUpdateExam({ ...exam, questions: updatedQuestions });
    
    resetForm();
  };

  const handleDeleteQuestion = (id: string) => {
    setQuestionToDelete(id);
    setShowDeleteConfirm(true);
  };

  const confirmDeleteQuestion = () => {
    if (questionToDelete) {
      const updated = questions.filter(q => q.id !== questionToDelete);
      setQuestions(updated);
      onUpdateExam({ ...exam, questions: updated });
      
      // If we deleted the question currently being edited, reset form
      if (editingQId === questionToDelete) {
        resetForm();
      }
      setQuestionToDelete(null);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Limit size client side (e.g. 2MB)
    if (file.size > 2 * 1024 * 1024) {
      setAlertMessage({ title: 'Ukuran File Terlalu Besar', message: 'Gambar kegedean. Maksimal 2MB ya.', variant: 'warning' });
      setShowAlert(true);
      return;
    }

    setIsUploading(true);
    
    // Convert to Base64
    const reader = new FileReader();
    reader.onloadend = async () => {
        const base64String = reader.result as string;
        try {
            const res = await api.uploadImage(base64String, file.name);
            setNewQImage(res.url);
        } catch (err) {
            console.error(err);
            setAlertMessage({ title: 'Upload Gagal', message: 'Gagal upload gambar. Cek koneksi atau script backend.', variant: 'error' });
            setShowAlert(true);
        } finally {
            setIsUploading(false);
        }
    };
    reader.readAsDataURL(file);
  };

  const updateMatchingPair = (index: number, field: 'left' | 'right', value: string) => {
    const updated = [...newMatchingPairs];
    updated[index][field] = value;
    setNewMatchingPairs(updated);
  };

  const addMatchingPair = () => {
    setNewMatchingPairs([...newMatchingPairs, {left: '', right: ''}]);
  };

  const removeMatchingPair = (index: number) => {
    if (newMatchingPairs.length <= 2) return;
    const updated = newMatchingPairs.filter((_, i) => i !== index);
    setNewMatchingPairs(updated);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={onBack}><ArrowLeft /></Button>
        <div>
          <h2 className="text-xl font-black">Kelola Soal: {exam.title}</h2>
          <p className="text-sm opacity-60 font-bold">{questions.length} Soal Tersimpan</p>
        </div>
      </div>

      {/* List Existing Questions */}
      <div className="space-y-4">
        {questions.map((q, idx) => (
          <Card key={q.id} className={`relative group transition-all ${editingQId === q.id ? 'border-[#4F46E5] ring-2 ring-[#4F46E5] ring-offset-2' : ''}`}>
            <div className="absolute top-2 right-2 flex gap-2">
              <Button 
                variant="outline" 
                size="icon" 
                className="h-8 w-8 bg-white hover:bg-yellow-100" 
                onClick={() => handleEditClick(q)}
                title="Edit Soal"
              >
                <Edit className="w-4 h-4" />
              </Button>
              <Button 
                variant="destructive" 
                size="icon" 
                className="h-8 w-8" 
                onClick={() => handleDeleteQuestion(q.id)}
                title="Hapus Soal"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
            
            <div className="flex gap-2 mb-2">
              <Badge variant="default">No. {idx + 1} • {q.type.replace('_', ' ')}</Badge>
              {q.passage && <Badge variant="warning">Ada Wacana</Badge>}
              {q.imageUrl && <Badge variant="success">Ada Gambar</Badge>}
            </div>

            {q.passage && (
              <div className="mb-3 p-3 bg-gray-100 border-l-4 border-black text-sm">
                 <div className="font-bold mb-1 opacity-50 uppercase text-xs">Preview Wacana:</div>
                 <div 
                    className="line-clamp-3 opacity-70 [&>ul]:list-disc [&>ul]:pl-4 [&>ol]:list-decimal [&>ol]:pl-4"
                    dangerouslySetInnerHTML={{ __html: q.passage }} 
                 />
              </div>
            )}

            {q.imageUrl && (
                <div className="mb-4">
                    <img src={q.imageUrl} alt="Soal" className="max-h-48 border-2 border-black object-contain" />
                </div>
            )}

            <p className="font-bold mb-2 pr-20">{q.text}</p>
            
            {q.type === 'PILIHAN_GANDA' && q.options && (
              <ul className="list-disc pl-5 text-sm space-y-1">
                {q.options.map((opt, i) => (
                  <li key={i} className={i.toString() === q.correctKey ? "font-bold text-green-700 underline" : ""}>
                    {opt}
                  </li>
                ))}
              </ul>
            )}

            {q.type === 'BENAR_SALAH' && (
              <div className="text-sm font-bold mt-2">
                Kunci: <span className={q.correctKey === 'true' ? 'text-green-600' : 'text-red-600'}>{q.correctKey === 'true' ? 'BENAR' : 'SALAH'}</span>
              </div>
            )}

            {q.type === 'ISIAN_SINGKAT' && (
              <div className="text-sm font-bold mt-2 text-green-700">
                Kunci Jawaban: "{q.correctKey}"
              </div>
            )}

            {q.type === 'MENJODOHKAN' && q.matchingPairs && (
              <div className="mt-2 grid gap-1 text-sm bg-gray-50 p-2 border-2 border-black/10">
                {q.matchingPairs.map((pair, i) => (
                  <div key={i} className="flex justify-between border-b border-gray-300 last:border-0 pb-1">
                    <span>{pair.left}</span>
                    <span className="font-bold">→ {pair.right}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ))}

        {questions.length === 0 && !isAdding && (
          <div className="text-center py-10 opacity-50 border-2 border-dashed border-black">
            Belum ada soal. Klik tombol di bawah untuk menambah.
          </div>
        )}
      </div>

      {/* Add/Edit Question Form */}
      {isAdding ? (
        <Card className="border-[#4F46E5] border-4 shadow-none">
          <div className="flex justify-between items-center mb-4">
             <h3 className="font-black text-lg text-[#4F46E5]">
                {editingQId ? 'Edit Soal' : 'Tambah Soal Baru'}
             </h3>
             {editingQId && <Badge variant="warning">Mode Edit</Badge>}
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block font-bold text-sm mb-1">Tipe Soal</label>
              <select 
                className="w-full border-2 border-black p-2 font-bold"
                value={newQType}
                onChange={(e) => setNewQType(e.target.value as QuestionType)}
              >
                <option value="PILIHAN_GANDA">Pilihan Ganda</option>
                <option value="BENAR_SALAH">Benar / Salah</option>
                <option value="MENJODOHKAN">Menjodohkan</option>
                <option value="ISIAN_SINGKAT">Isian Singkat</option>
                <option value="URAIAN">Uraian (Esai)</option>
              </select>
            </div>

            {/* PASSAGE TOGGLE */}
            <div>
               <div className="flex items-center justify-between mb-2">
                 <label className="font-bold text-sm">Wacana / Stimulus</label>
                 <Button 
                    type="button" 
                    size="sm" 
                    variant={showPassageInput ? 'destructive' : 'secondary'} 
                    onClick={() => setShowPassageInput(!showPassageInput)}
                 >
                    {showPassageInput ? 'Hapus Wacana' : '+ Tambah Wacana'}
                 </Button>
               </div>
               
               {showPassageInput && (
                 <div className="animate-in fade-in slide-in-from-top-2">
                    <RichTextEditor
                      value={newQPassage}
                      onChange={setNewQPassage}
                      placeholder="Tulis wacana atau instruksi soal di sini..."
                      className="min-h-[200px]"
                    />
                 </div>
               )}
            </div>

            {/* IMAGE UPLOAD TOGGLE */}
            <div>
                <label className="block font-bold text-sm mb-1">Gambar Soal (Opsional)</label>
                
                {newQImage ? (
                    <div className="mb-2 relative inline-block">
                        <img src={newQImage} alt="Preview" className="h-32 border-2 border-black object-contain bg-gray-100" />
                        <Button 
                            variant="destructive" 
                            size="icon" 
                            className="absolute -top-2 -right-2 w-6 h-6 rounded-full"
                            onClick={() => setNewQImage('')}
                        >
                            <X className="w-3 h-3" />
                        </Button>
                    </div>
                ) : (
                    <div className="flex gap-2">
                        <input 
                            type="file" 
                            accept="image/*" 
                            className="hidden" 
                            ref={fileInputRef}
                            onChange={handleImageUpload}
                        />
                        <Button 
                            type="button"
                            variant="outline" 
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploading}
                            className="w-full border-dashed"
                        >
                            {isUploading ? (
                                <><Loader2 className="w-4 h-4 animate-spin mr-2"/> Mengupload ke Drive...</>
                            ) : (
                                <><ImageIcon className="w-4 h-4 mr-2"/> Upload Gambar (Max 2MB)</>
                            )}
                        </Button>
                    </div>
                )}
            </div>

            <div>
              <label className="block font-bold text-sm mb-1">Pertanyaan / Instruksi</label>
              <Textarea 
                value={newQText} 
                onChange={e => setNewQText(e.target.value)} 
                placeholder="Tulis pertanyaan disini..."
                className="min-h-[100px]"
              />
            </div>

            {/* FORM: PILIHAN GANDA */}
            {newQType === 'PILIHAN_GANDA' && (
              <div className="space-y-2 bg-gray-50 p-4 border-2 border-black/10">
                <label className="block font-bold text-sm">Opsi Jawaban (Centang yang benar)</label>
                {newQOptions.map((opt, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <input 
                      type="radio" 
                      name="correct-opt" 
                      className="w-4 h-4 accent-[#4F46E5]"
                      checked={newQCorrect === i.toString()}
                      onChange={() => setNewQCorrect(i.toString())}
                    />
                    <Input 
                      value={opt} 
                      onChange={(e) => {
                        const newOpts = [...newQOptions];
                        newOpts[i] = e.target.value;
                        setNewQOptions(newOpts);
                      }}
                      placeholder={`Pilihan ${String.fromCharCode(65 + i)}`}
                      className="h-8 text-sm"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* FORM: BENAR SALAH */}
            {newQType === 'BENAR_SALAH' && (
               <div className="space-y-2 bg-gray-50 p-4 border-2 border-black/10">
                  <label className="block font-bold text-sm">Kunci Jawaban</label>
                  <div className="flex gap-4">
                    <label className={`flex items-center gap-2 p-3 border-2 border-black cursor-pointer ${newQTrueFalse === 'true' ? 'bg-[#51CF66]' : 'bg-white'}`}>
                      <input 
                        type="radio" 
                        className="w-4 h-4 accent-black"
                        checked={newQTrueFalse === 'true'}
                        onChange={() => setNewQTrueFalse('true')}
                      />
                      <span className="font-black">BENAR</span>
                    </label>
                    <label className={`flex items-center gap-2 p-3 border-2 border-black cursor-pointer ${newQTrueFalse === 'false' ? 'bg-[#FF6B6B] text-white' : 'bg-white'}`}>
                      <input 
                        type="radio" 
                        className="w-4 h-4 accent-black"
                        checked={newQTrueFalse === 'false'}
                        onChange={() => setNewQTrueFalse('false')}
                      />
                      <span className="font-black">SALAH</span>
                    </label>
                  </div>
               </div>
            )}

            {/* FORM: ISIAN SINGKAT */}
            {newQType === 'ISIAN_SINGKAT' && (
              <div className="space-y-2 bg-gray-50 p-4 border-2 border-black/10">
                <label className="block font-bold text-sm">Kunci Jawaban (Singkat & Jelas)</label>
                <Input 
                  value={newQShortAnswerKey}
                  onChange={(e) => setNewQShortAnswerKey(e.target.value)}
                  placeholder="Contoh: Newton, Fotosintesis, 10 m/s..."
                />
                <p className="text-xs text-gray-500 font-medium">Sistem akan mencocokkan jawaban siswa (tidak case-sensitive).</p>
              </div>
            )}

            {/* FORM: MENJODOHKAN */}
            {newQType === 'MENJODOHKAN' && (
              <div className="space-y-2 bg-gray-50 p-4 border-2 border-black/10">
                <label className="block font-bold text-sm mb-2">Pasangan Jawaban (Kiri = Soal, Kanan = Jawaban)</label>
                {newMatchingPairs.map((pair, i) => (
                  <div key={i} className="flex gap-2 items-center mb-2">
                    <span className="font-bold text-xs w-4">{i+1}.</span>
                    <Input 
                      value={pair.left} 
                      onChange={(e) => updateMatchingPair(i, 'left', e.target.value)}
                      placeholder="Item Kiri (Premis)"
                      className="h-9 text-sm"
                    />
                    <span className="font-black">→</span>
                    <Input 
                      value={pair.right} 
                      onChange={(e) => updateMatchingPair(i, 'right', e.target.value)}
                      placeholder="Item Kanan (Jawaban)"
                      className="h-9 text-sm"
                    />
                    <Button 
                      variant="destructive" 
                      size="icon" 
                      className="h-9 w-9 shrink-0" 
                      onClick={() => removeMatchingPair(i)}
                      disabled={newMatchingPairs.length <= 2}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
                <Button variant="secondary" size="sm" onClick={addMatchingPair} className="mt-2 w-full">
                  <Plus className="w-4 h-4 mr-1" /> Tambah Pasangan
                </Button>
              </div>
            )}

            {/* FORM: URAIAN */}
            {newQType === 'URAIAN' && (
               <div className="bg-yellow-50 p-4 border-2 border-black/10">
                 <p className="text-sm font-bold">ℹ️ Soal Uraian memerlukan pemeriksaan manual oleh Guru. Nilai otomatis = 0.</p>
               </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={resetForm}>Batal</Button>
              <Button variant="primary" onClick={handleSaveQuestion}>
                {editingQId ? 'Update Soal' : 'Simpan Soal'}
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <Button variant="secondary" className="w-full py-4 border-dashed" onClick={() => setIsAdding(true)}>
          <Plus className="w-5 h-5 mr-2" /> Tambah Soal Baru
        </Button>
      )}

      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => {
          setShowDeleteConfirm(false);
          setQuestionToDelete(null);
        }}
        onConfirm={confirmDeleteQuestion}
        title="Hapus Soal?"
        message="Yakin ingin menghapus soal ini?"
        variant="warning"
        confirmText="Ya, Hapus"
        cancelText="Batal"
      />

      <AlertDialog
        isOpen={showAlert}
        onClose={() => setShowAlert(false)}
        title={alertMessage.title}
        message={alertMessage.message}
        variant={alertMessage.variant}
      />
    </div>
  );
};
