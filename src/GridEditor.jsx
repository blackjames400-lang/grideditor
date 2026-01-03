import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  doc, 
  onSnapshot, 
  collection, 
  deleteDoc, 
  addDoc,
  updateDoc,
  getDocs,
  writeBatch,
  deleteField
} from 'firebase/firestore';
import { 
  getAuth, 
  signInAnonymously, 
  signInWithCustomToken, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  ArrowRight, 
  Sparkles, 
  Percent, 
  Crown, 
  Trophy,
  ArrowUpRight,
  Database,
  Image as ImageIcon,
  ImageOff,
  Palette,
  RefreshCw,
  Plus,
  X,
  Upload,
  Terminal,
  Layers,
  Layout,
  MousePointer2,
  Trash2,
  Check,
  Edit2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ChevronUp,
  ChevronDown,
  AlignCenterVertical,
  Type,
  Baseline,
  Bold,
  CaseSensitive,
  PlusCircle,
  MinusCircle
} from 'lucide-react';

// --- Firebase 초기화 ---
const firebaseConfig = {
  apiKey: "AIzaSyCwwpNjuhAiSGm6M9jG-ECSi6eUNZ0S4lk",
  authDomain: "lifit-grid.firebaseapp.com",
  projectId: "lifit-grid",
  storageBucket: "lifit-grid.firebasestorage.app",
  messagingSenderId: "804633653466",
  appId: "1:804633653466:web:0ce78c796323f3c6bbb5e3",
  measurementId: "G-9L98P4NR52"
};

// [수정 사항] 서비스 초기화 및 변수 선언 추가
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = "lifit-web-editor"; // Firestore 경로에 사용될 식별자입니다.

// 아이콘 맵핑
const IconMap = {
  ArrowRight,
  Sparkles,
  Percent,
  Crown,
  Trophy,
  ArrowUpRight,
  Layers,
  Layout
};

// 레이아웃 옵션
const LAYOUT_OPTIONS = [
  { id: "small", label: "Small (1x1)", class: "md:col-span-1 md:row-span-1" },
  { id: "double", label: "Horizontal (2x1)", class: "md:col-span-2 md:row-span-1" },
  { id: "full", label: "Wide Full (3x1)", class: "md:col-span-3 md:row-span-1" },
  { id: "tall", label: "Tall (1x2)", class: "md:col-span-1 md:row-span-2" },
  { id: "hero", label: "Hero (2x2)", class: "md:col-span-2 md:row-span-2" }
];

export default function App() {
  const [promotions, setPromotions] = useState([]);
  const [user, setUser] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  
  // 편집 상태
  const [editTargetId, setEditTargetId] = useState(null);
  
  const [newPromo, setNewPromo] = useState({
    title: "New Campaign",
    subtitle: "Campaign description goes here.",
    badge: "FEATURED",
    type: "PROMO",
    color: "#ffffff",
    titleColor: "#18181b",
    subtitleColor: "#71717a",
    image: null,
    icon: "ArrowRight",
    layout: "md:col-span-1 md:row-span-1",
    alignX: "text-left",
    alignY: "justify-between",
    titleSize: 24,
    isTitleBold: true
  });

  const fileInputRef = useRef(null);
  const gridEditFileInputRef = useRef(null);

  // 이미지 압축 유틸리티
  const compressImage = (base64Str, maxWidth = 1000, maxHeight = 1000) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxWidth) { height *= maxWidth / width; width = maxWidth; }
        } else {
          if (height > maxHeight) { width *= maxHeight / height; height = maxHeight; }
        }
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
    });
  };

  // 1. 인증
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("인증 에러:", err);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, setUser);
    return () => unsubscribe();
  }, []);

  // 2. 실시간 데이터 수신
  useEffect(() => {
    if (!user) return;
    const promosRef = collection(db, 'artifacts', appId, 'public', 'data', 'editorial_custom_bento');
    const unsubscribe = onSnapshot(promosRef, (snapshot) => {
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPromotions(items.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
      setIsSyncing(false);
    }, (error) => console.error("Snapshot error:", error));
    return () => unsubscribe();
  }, [user]);

  // 이미지 업로드 핸들러 (생성 모달용)
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const compressed = await compressImage(reader.result);
        setNewPromo(prev => ({ ...prev, image: compressed }));
        // [중요] 동일 파일 재선택을 위해 value 초기화
        e.target.value = "";
      };
      reader.readAsDataURL(file);
    }
  };

  // 이미지 교체 핸들러 (그리드 카드용)
  const handleGridImageUpdate = (e) => {
    const file = e.target.files[0];
    if (file && editTargetId) {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const compressed = await compressImage(reader.result);
        await updateField(editTargetId, { image: compressed });
        setEditTargetId(null);
        // [중요] 동일 파일 재선택을 위해 value 초기화
        e.target.value = "";
      };
      reader.readAsDataURL(file);
    }
  };

  // 특정 필드 업데이트
  const updateField = async (id, data) => {
    try {
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'editorial_custom_bento', id);
      await updateDoc(docRef, data);
    } catch (err) {
      console.error("업데이트 에러:", err);
    }
  };

  // 새 카드 저장
  const handleSave = async (e) => {
    e.preventDefault();
    if (!user || !newPromo.title) return;
    setIsSaving(true);
    try {
      const promosRef = collection(db, 'artifacts', appId, 'public', 'data', 'editorial_custom_bento');
      await addDoc(promosRef, {
        ...newPromo,
        createdAt: new Date().toISOString()
      });
      setNewPromo({ 
        title: "New Campaign", subtitle: "Campaign description goes here.", badge: "FEATURED", type: "PROMO", color: "#ffffff", 
        titleColor: "#18181b", subtitleColor: "#71717a", image: null, icon: "ArrowRight",
        layout: "md:col-span-1 md:row-span-1",
        alignX: "text-left", alignY: "justify-between", titleSize: 24, isTitleBold: true
      });
      setIsFormOpen(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'editorial_custom_bento', id));
    } catch (err) {
      console.error("Delete Error:", err);
    }
  };

  // 이미지 삭제 기능
  const handleRemoveImage = async (id) => {
    if (!user) return;
    try {
      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'editorial_custom_bento', id);
      await updateDoc(docRef, { image: deleteField() });
    } catch (err) {
      console.error("Image Removal Error:", err);
    }
  };

  const handleClearAll = async () => {
    if (!user) return;
    setIsSyncing(true);
    try {
      const promosRef = collection(db, 'artifacts', appId, 'public', 'data', 'editorial_custom_bento');
      const snapshot = await getDocs(promosRef);
      const batch = writeBatch(db);
      snapshot.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    } catch (err) {
      console.error(err);
      setIsSyncing(false);
    }
  };

  if (!user) return (
    <div className="min-h-screen bg-[#f3f4f6] flex items-center justify-center text-indigo-600">
      <Terminal className="animate-pulse w-10 h-10" />
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f3f4f6] text-zinc-900 font-sans selection:bg-indigo-100 selection:text-indigo-900 p-4 md:p-8 flex flex-col items-center text-[13px]">
      
      {/* 그리드 전용 이미지 업로드 인풋 (히든) */}
      <input 
        type="file" 
        ref={gridEditFileInputRef} 
        onChange={handleGridImageUpdate} 
        className="hidden" 
        accept="image/*" 
      />

      <div className="max-w-7xl w-full">
        {/* Header Area */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 px-4 gap-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white flex items-center justify-center rounded-2xl shadow-sm border border-zinc-200">
                <Layout className="w-6 h-6 text-indigo-600" />
              </div>
              <span className="text-zinc-500 font-bold tracking-[0.3em] text-[10px] uppercase">
                Studio Management System
              </span>
            </div>
            <h2 className="text-6xl font-black tracking-tighter italic leading-none">
              Design <span className="text-indigo-600 font-sans not-italic underline decoration-zinc-300 underline-offset-[12px]">Editor</span>
            </h2>
          </div>

          <div className="flex items-center gap-4">
            {promotions.length > 0 && (
              <button 
                onClick={handleClearAll}
                className="flex items-center gap-2 text-zinc-400 hover:text-red-500 transition-colors text-xs font-bold tracking-widest uppercase py-2 px-4"
              >
                <Trash2 size={14} /> Clear All
              </button>
            )}
            
            <button 
              onClick={() => setIsFormOpen(true)}
              className="group flex items-center gap-3 bg-indigo-600 text-white px-10 py-5 rounded-full font-black hover:bg-indigo-500 transition-all active:scale-95 shadow-xl shadow-indigo-200"
            >
              <Plus className="w-6 h-6 group-hover:rotate-90 transition-transform duration-500" strokeWidth={4} />
              <span className="text-base tracking-widest uppercase">Create Card</span>
            </button>
          </div>
        </header>

        {/* --- Bento Grid Area --- */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 auto-rows-[220px] md:auto-rows-[300px]">
          {promotions.length === 0 && !isSyncing && (
            <div className="md:col-span-3 h-[400px] flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 rounded-[3rem] bg-white/50">
              <Layers size={48} className="mb-4 text-zinc-200" />
              <p className="font-bold tracking-widest uppercase text-zinc-400 text-xs">No Cards Active</p>
              <button onClick={() => setIsFormOpen(true)} className="mt-6 bg-indigo-600 text-white px-6 py-2 rounded-full font-bold shadow-lg shadow-indigo-100">
                Create your first card
              </button>
            </div>
          )}

          {promotions.map((item) => {
            const Icon = IconMap[item.icon] || ArrowUpRight;
            const alignX = item.alignX || 'text-left';
            const alignY = item.alignY || 'justify-between';
            const titleSize = item.titleSize || 32;
            const isTitleBold = item.isTitleBold !== false;

            return (
              <div 
                key={item.id}
                className={`${item.layout} group relative rounded-[3.5rem] border border-zinc-200 bg-white overflow-hidden transition-all duration-700 hover:border-indigo-300 hover:shadow-2xl hover:shadow-indigo-100/50 flex flex-col`}
              >
                <div 
                  className="absolute inset-0" 
                  style={{ backgroundColor: item.color || '#ffffff' }}
                />
                
                {item.image && (
                  <img 
                    src={item.image} 
                    className="absolute inset-0 w-full h-full object-cover opacity-100 group-hover:scale-110 transition-all duration-1000" 
                    alt="" 
                  />
                )}
                
                {item.image && (
                    <div className="absolute inset-0 bg-black/5 pointer-events-none group-hover:bg-black/0 transition-colors duration-500" />
                )}

                {/* --- Quick Action Bar --- */}
                <div className="absolute top-6 right-6 z-30 opacity-0 group-hover:opacity-100 flex flex-col items-end gap-2 transition-all translate-y-1 group-hover:translate-y-0 max-w-[160px]">
                  <div className="flex gap-2">
                    <div className="flex bg-white/90 backdrop-blur-xl rounded-full border border-zinc-200 p-1 shadow-sm">
                      <button onClick={() => updateField(item.id, { alignX: 'text-left' })} className={`p-1.5 rounded-full ${alignX === 'text-left' ? 'bg-indigo-500 text-white' : 'text-zinc-400 hover:text-zinc-900'}`}><AlignLeft size={12}/></button>
                      <button onClick={() => updateField(item.id, { alignX: 'text-center' })} className={`p-1.5 rounded-full ${alignX === 'text-center' ? 'bg-indigo-500 text-white' : 'text-zinc-400 hover:text-zinc-900'}`}><AlignCenter size={12}/></button>
                      <button onClick={() => updateField(item.id, { alignX: 'text-right' })} className={`p-1.5 rounded-full ${alignX === 'text-right' ? 'bg-indigo-500 text-white' : 'text-zinc-400 hover:text-zinc-900'}`}><AlignRight size={12}/></button>
                    </div>
                    
                    <div className="flex bg-white/90 backdrop-blur-xl rounded-full border border-zinc-200 p-1 shadow-sm">
                      <button onClick={() => updateField(item.id, { alignY: 'justify-start' })} className={`p-1.5 rounded-full ${alignY === 'justify-start' ? 'bg-indigo-500 text-white' : 'text-zinc-400'}`}><ChevronUp size={12}/></button>
                      <button onClick={() => updateField(item.id, { alignY: 'justify-center' })} className={`p-1.5 rounded-full ${alignY === 'justify-center' ? 'bg-indigo-500 text-white' : 'text-zinc-400'}`}><AlignCenterVertical size={12}/></button>
                      <button onClick={() => updateField(item.id, { alignY: 'justify-end' })} className={`p-1.5 rounded-full ${alignY === 'justify-end' ? 'bg-indigo-500 text-white' : 'text-zinc-400'}`}><ChevronDown size={12}/></button>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <div className="flex bg-white/90 backdrop-blur-xl rounded-full border border-zinc-200 p-1 shadow-sm">
                      <button onClick={() => updateField(item.id, { titleSize: titleSize + 4 })} className="p-1.5 text-zinc-400 hover:text-indigo-500"><PlusCircle size={14}/></button>
                      <button onClick={() => updateField(item.id, { titleSize: Math.max(12, titleSize - 4) })} className="p-1.5 text-zinc-400 hover:text-indigo-500"><MinusCircle size={14}/></button>
                      <button onClick={() => updateField(item.id, { isTitleBold: !isTitleBold })} className={`p-1.5 rounded-full ${isTitleBold ? 'bg-indigo-500 text-white' : 'text-zinc-400'}`}><Bold size={12}/></button>
                    </div>

                    <div className="flex bg-white/90 backdrop-blur-xl rounded-full border border-zinc-200 p-1 shadow-sm">
                      <label className="p-1.5 text-zinc-400 hover:text-indigo-500 cursor-pointer relative">
                        <Baseline size={14} />
                        <input type="color" value={item.titleColor || '#18181b'} onChange={(e) => updateField(item.id, { titleColor: e.target.value })} className="absolute inset-0 opacity-0 cursor-pointer" />
                      </label>
                      <label className="p-1.5 text-zinc-400 hover:text-indigo-500 cursor-pointer relative border-l border-zinc-100">
                        <Palette size={14} />
                        <input type="color" value={item.color || '#ffffff'} onChange={(e) => updateField(item.id, { color: e.target.value })} className="absolute inset-0 opacity-0 cursor-pointer" />
                      </label>
                    </div>

                    <div className="flex bg-white/90 backdrop-blur-xl rounded-full border border-zinc-200 p-1 shadow-sm">
                      <button 
                        onClick={() => { setEditTargetId(item.id); gridEditFileInputRef.current.click(); }} 
                        className="p-1.5 text-zinc-400 hover:text-indigo-500" 
                        title="이미지 교체"
                      >
                        <ImageIcon size={14} />
                      </button>
                      
                      {item.image && (
                        <button 
                          onClick={() => handleRemoveImage(item.id)} 
                          className="p-1.5 text-zinc-400 hover:text-red-500" 
                          title="이미지 제거"
                        >
                          <ImageOff size={14} />
                        </button>
                      )}
                      
                      <button onClick={() => handleDelete(item.id)} className="p-1.5 text-zinc-400 hover:text-red-500" title="카드 전체 삭제"><X size={14} /></button>
                    </div>
                  </div>
                </div>

                {/* --- 카드 콘텐츠 --- */}
                <div className={`relative h-full p-10 flex flex-col z-10 ${alignY} ${alignX}`}>
                  <div className="space-y-4 w-full">
                    <div className={`flex items-start h-8 ${alignX === 'text-center' ? 'justify-center' : alignX === 'text-right' ? 'justify-end' : 'justify-start'}`}>
                        <span 
                          contentEditable
                          suppressContentEditableWarning
                          onBlur={(e) => updateField(item.id, { badge: e.target.innerText })}
                          className="inline-block px-3 py-1 rounded-full text-[9px] font-black tracking-[0.2em] uppercase backdrop-blur-md border bg-white/20 border-white/30 outline-none focus:bg-indigo-500/10 cursor-text pointer-events-auto shadow-sm"
                          style={{ color: item.titleColor || '#18181b' }}
                        >
                          {item.badge || 'FEATURED'}
                        </span>
                    </div>
                    
                    <h3 
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => updateField(item.id, { title: e.target.innerText })}
                      style={{ 
                        color: item.titleColor || '#18181b', 
                        fontSize: `${titleSize}px`,
                        fontWeight: isTitleBold ? '900' : '400',
                        textShadow: item.image ? '0 1px 4px rgba(255,255,255,0.7)' : 'none'
                      }}
                      className="tracking-tighter leading-tight outline-none focus:bg-indigo-500/10 rounded px-1 transition-all cursor-text pointer-events-auto"
                    >
                      {item.title}
                    </h3>
                  </div>

                  <div className={`flex flex-col gap-6 w-full ${alignX === 'text-center' ? 'items-center' : alignX === 'text-right' ? 'items-end' : 'items-start'}`}>
                    <p 
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => updateField(item.id, { subtitle: e.target.innerText })}
                      style={{ 
                        color: item.subtitleColor || '#71717a',
                        textShadow: item.image ? '0 1px 3px rgba(255,255,255,0.6)' : 'none'
                      }}
                      className={`leading-relaxed outline-none focus:bg-indigo-500/10 rounded px-1 transition-all cursor-text pointer-events-auto ${item.layout.includes("col-span-2") ? 'max-w-md text-lg' : 'max-w-[220px] text-[11px]'}`}
                    >
                      {item.subtitle}
                    </p>
                    
                    <div className="w-14 h-14 backdrop-blur-3xl rounded-2xl flex items-center justify-center transition-all border border-white/40 bg-white/20 shadow-sm group-hover:bg-indigo-600 group-hover:text-white" style={{ color: item.titleColor || '#18181b' }}>
                      <Icon className="w-6 h-6" />
                    </div>
                  </div>
                </div>
                <div className="absolute bottom-0 left-0 h-1.5 bg-indigo-600 transition-all duration-700 w-0 group-hover:w-full" />
              </div>
            );
          })}
        </div>
      </div>

      {/* --- 카드 생성 모달 --- */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-zinc-900/60 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white border border-zinc-200 w-full max-w-2xl rounded-[3.5rem] shadow-3xl overflow-hidden p-12 relative animate-in zoom-in-95 duration-300 max-h-[90vh] overflow-y-auto text-zinc-900">
            <button onClick={() => setIsFormOpen(false)} className="absolute top-10 right-10 text-zinc-400 hover:text-zinc-900 transition-colors">
              <X size={32} />
            </button>
            <h2 className="text-4xl font-black mb-12 tracking-tighter italic leading-none">Create <span className="text-indigo-600 font-sans not-italic">Grid Card</span></h2>
            
            <form onSubmit={handleSave} className="space-y-8">
              <div>
                <label className="text-[10px] font-black text-zinc-400 uppercase tracking-widest block mb-4 font-mono">Select Grid Size</label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {LAYOUT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNewPromo({...newPromo, layout: opt.class})}
                      className={`flex flex-col items-center justify-center gap-1 p-4 rounded-2xl border-2 transition-all font-bold text-xs ${newPromo.layout === opt.class ? 'border-indigo-600 bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'border-zinc-100 bg-zinc-50 text-zinc-400 hover:border-zinc-200 hover:text-zinc-600'}`}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-10">
                <div className="space-y-8">
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-widest block mb-3 font-mono text-zinc-400">Title</label>
                    <input 
                      type="text" required value={newPromo.title}
                      onChange={(e) => setNewPromo({...newPromo, title: e.target.value})}
                      className="w-full bg-transparent border-b-2 border-zinc-100 focus:border-indigo-600 outline-none py-2 text-2xl font-bold transition-all placeholder:text-zinc-200 text-zinc-900"
                    />
                  </div>
                  <div className="flex gap-4">
                    <div className="flex-1">
                      <label className="text-[10px] font-black uppercase tracking-widest block mb-3 font-mono text-zinc-400">Accent Color</label>
                      <div className="flex items-center gap-4 bg-zinc-50 px-4 py-3.5 rounded-2xl border border-zinc-100">
                        <input type="color" value={newPromo.color} onChange={(e) => setNewPromo({...newPromo, color: e.target.value})} className="w-8 h-8 rounded-full bg-transparent border-none cursor-pointer" />
                        <span className="text-[11px] font-mono font-bold text-zinc-400 uppercase">{newPromo.color}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest block mb-3 font-mono text-indigo-600">Visual Background</label>
                  <div onClick={() => fileInputRef.current?.click()} className="w-full h-44 bg-zinc-50 border-2 border-dashed border-zinc-200 rounded-[2.5rem] flex flex-col items-center justify-center cursor-pointer group hover:bg-indigo-50/50 transition-all overflow-hidden relative shadow-inner">
                    {newPromo.image ? <img src={newPromo.image} className="w-full h-full object-cover" alt="" /> : (
                      <>
                        <Upload className="text-zinc-300 group-hover:text-indigo-600 mb-2 transition-colors" size={32} />
                        <span className="text-[10px] font-bold text-zinc-300 tracking-widest font-mono uppercase">Upload Image</span>
                      </>
                    )}
                    <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" accept="image/*" />
                  </div>
                </div>
              </div>

              <button 
                type="submit" disabled={isSaving}
                className="w-full py-6 bg-indigo-600 text-white rounded-full font-black text-xl hover:bg-indigo-700 transition-all active:scale-[0.98] disabled:opacity-50 shadow-2xl shadow-indigo-200"
              >
                {isSaving ? "Publishing..." : "Launch Grid Item"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Footer Area */}
      <footer className="max-w-7xl mx-auto w-full mt-20 pb-12 border-t border-zinc-200 pt-10 px-4 text-[9px] text-zinc-400 flex justify-between uppercase tracking-widest">
         <span>Interactive Editorial Engine v13.6</span>
         <span className="opacity-50">© 2025 STUDIO DESIGN HUB</span>
      </footer>
    </div>
  );
}