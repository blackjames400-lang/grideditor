// 1. Firebase 모듈을 CDN 주소로 가져오기 (브라우저 직접 실행용)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { 
    getFirestore, 
    doc, 
    setDoc, 
    getDoc, 
    onSnapshot 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js"; 
import { 
    getAuth, 
    GoogleAuthProvider, 
    signInWithPopup, 
    onAuthStateChanged,
    signOut 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

// 2. Firebase 설정 (라이핏 정식 프로젝트)
const firebaseConfig = {
  apiKey: "AIzaSyCoiFWuURhTzQmV6LrFkpVRQEUdDJ2AeIM",
  authDomain: "lifit-bed-official.firebaseapp.com",
  projectId: "lifit-bed-official",
  storageBucket: "lifit-bed-official.firebasestorage.app",
  messagingSenderId: "78144220972",
  appId: "1:78144220972:web:461e71c9c6971ad0340689",
  measurementId: "G-YTWX5501WN"
};

const appId = 'grid-cms-editor';
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

// 3. 상태 관리 및 설정값
let user = null;
let currentLayout = []; 
let textObjects = [];   
let currentPatternId = 1;
let previewMode = 'mobile'; 
let draggingIndex = null;
const pcGridRows = 2; 
const unitSize = 160; 
const gapSize = 4;

const defaultSlotProps = { img: '', color: '#f1f5f9', w: 1, h: 1 };
const defaultTextProps = {
    content: '디자인 텍스트', textColor: '#ffffff', bgColor: 'transparent',
    fontSize: 32, fontWeight: 700, fontFamily: "'Pretendard', sans-serif",
    textOpacity: 1, letterSpacing: 0, rotation: 0, strokeWidth: 1,
    posX: 50, posY: 50, textAlign: 'center', isItalic: false,
    isUnderline: false, hasStroke: false, strokeColor: '#000000'
};

const patterns = {
    1: [{w: 1, h: 1, color: '#6366f1', img: ''}, {w: 1, h: 1, color: '#818cf8', img: ''}],
    2: [{w: 2, h: 1, color: '#3b82f6', img: ''}],
    3: [{w: 1, h: 2, color: '#f59e0b', img: ''}, {w: 1, h: 1, color: '#fbbf24', img: ''}, {w: 1, h: 1, color: '#fcd34d', img: ''}],
    4: [{w: 1, h: 2, color: '#10b981', img: ''}, {w: 1, h: 2, color: '#34d399', img: ''}],
    5: [{w: 2, h: 1, color: '#ec4899', img: ''}, {w: 1, h: 1, color: '#f472b6', img: ''}, {w: 1, h: 1, color: '#f9a8d4', img: ''}],
    6: [{w: 1, h: 1, color: '#8b5cf6', img: ''}, {w: 1, h: 1, color: '#a78bfa', img: ''}, {w: 2, h: 1, color: '#c4b5fd', img: ''}],
    7: [{w: 1, h: 1, color: '#0f172a', img: ''}, {w: 1, h: 1, color: '#1e293b', img: ''}, {w: 1, h: 1, color: '#334155', img: ''}, {w: 1, h: 1, color: '#475569', img: ''}],
    8: [{w: 1, h: 1, color: '#f87171', img: ''}, {w: 1, h: 2, color: '#fb923c', img: ''}, {w: 1, h: 1, color: '#f87171', img: ''}],
    9: [{w: 2, h: 1, color: '#2dd4bf', img: ''}, {w: 2, h: 1, color: '#0d9488', img: ''}]
};

const fontOptions = [
    { name: '프리텐다드 (기본)', value: "'Pretendard', sans-serif" },
    { name: '블랙한산스 (강조)', value: "'Black Han Sans', sans-serif" },
    { name: 'IBM Plex Sans KR', value: "'IBM Plex Sans KR', sans-serif" },
    { name: '나눔붓글씨', value: "'Nanum Brush Script', cursive" },
    { name: '나눔펜글씨', value: "'Nanum Pen Script', cursive" },
    { name: '베이글팻원', value: "'Bagel Fat One', cursive" },
    { name: '고운바탕', value: "'Gowun Batang', serif" },
    { name: '고운돋움', value: "'Gowun Dodum', sans-serif" },
    { name: '해바라기', value: "'Sunflower', sans-serif" },
    { name: '싱글데이', value: "'Single Day', cursive" },
    { name: '함렛', value: "'Hahmlet', serif" },
    { name: '연성체', value: "'Yeon Sung', cursive" },
    { name: '주아체', value: "'Jua', sans-serif" },
    { name: '동글체', value: "'Dongle', sans-serif" },
    { name: '노토산스', value: "'Noto Sans KR', sans-serif" },
    { name: '나눔고딕', value: "'Nanum Gothic', sans-serif" }
];

const sanitize = (data) => JSON.parse(JSON.stringify(data, (k, v) => v === undefined ? null : v));

// 4. 구글 로그인/로그아웃 함수
window.loginWithGoogle = async () => {
    try {
        const result = await signInWithPopup(auth, provider);
        showToast(`환영합니다, ${result.user.displayName}님!`);
    } catch (e) {
        showToast("로그인 실패", "error");
        console.error(e);
    }
};

window.logout = () => {
    signOut(auth).then(() => {
        showToast("로그아웃 되었습니다.");
        location.reload();
    });
};

window.publishToFirebase = async (target) => {
    if (!auth.currentUser || auth.currentUser.email !== "inoo9973@gmail.com") {
        showToast("관리자 권한이 없습니다.", "error");
        return;
    }

    const btnId = target === 'mobile' ? 'save-btn-mobile' : 'save-btn-pc';
    const btn = document.getElementById(btnId);
    const originalText = btn.innerText;
    btn.disabled = true; btn.innerText = "반영 중...";

    try {
        const docName = target === 'mobile' ? 'currentLayout_mobile' : 'currentLayout_pc';
        const layoutDoc = doc(db, 'artifacts', appId, 'public', 'data', 'web', docName); 

        await setDoc(layoutDoc, { 
            slots: sanitize(currentLayout), 
            texts: sanitize(textObjects), 
            lastModified: new Date().toISOString(),
            editorEmail: auth.currentUser.email
        });
        showToast(`${target.toUpperCase()} 서버 반영 성공!`);
    } catch (e) { 
        showToast("저장 권한이 없습니다.", "error"); 
        console.error(e);
    } finally { 
        btn.disabled = false; btn.innerText = originalText; 
    }
};

// 5. 유틸리티 및 렌더링 함수
window.togglePreview = (mode) => { previewMode = mode; loadLatestData(); };
window.applyPattern = (id) => {
    currentPatternId = id; 
    currentLayout = patterns[id].map(p => ({ ...defaultSlotProps, ...p, id: Date.now() + Math.random() }));
    renderGrid(); renderEditor();
};
window.addGridSlot = (type) => {
    let w = 1, h = 1;
    if (type === 'rect-h') w = 2; else if (type === 'rect-v') h = 2;
    currentLayout.push({ ...defaultSlotProps, w, h, id: Date.now() });
    renderGrid(); renderEditor();
};
window.removeGridSlot = (i) => { currentLayout.splice(i, 1); renderGrid(); renderEditor(); };
window.addTextObject = () => { textObjects.push({ ...defaultTextProps, id: Date.now() }); renderGrid(); renderEditor(); };
window.removeTextObject = (i) => { textObjects.splice(i, 1); renderGrid(); renderEditor(); };
window.updateTextProp = (i, f, v) => { textObjects[i][f] = v; renderGrid(); };
window.updateSlotProp = (i, f, v) => { currentLayout[i][f] = v; renderGrid(); };

window.handleFileUpload = (i, e) => {
    const reader = new FileReader();
    reader.onload = (ev) => { currentLayout[i].img = ev.target.result; renderGrid(); renderEditor(); };
    reader.readAsDataURL(e.target.files[0]);
};

window.startDrag = (i, e) => {
    draggingIndex = i;
    const container = document.getElementById('grid-output');
    const move = (ev) => {
        const rect = container.getBoundingClientRect();
        textObjects[draggingIndex].posX = Math.round(Math.max(0, Math.min(100, ((ev.clientX - rect.left) / rect.width) * 100)));
        textObjects[draggingIndex].posY = Math.round(Math.max(0, Math.min(100, ((ev.clientY - rect.top) / rect.height) * 100)));
        renderGrid();
    };
    const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); renderEditor(); };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
};

async function loadLatestData() {
    try {
        const layoutDoc = doc(db, 'artifacts', appId, 'public', 'data', 'web', `currentLayout_${previewMode}`);
        const snap = await getDoc(layoutDoc);
        if (snap.exists()) {
            const data = snap.data();
            currentLayout = data.slots || [];
            textObjects = data.texts || [];
            renderGrid(); renderEditor();
        } else { window.applyPattern(1); }
    } catch (e) { window.applyPattern(1); }
}

function renderGrid() {
    const output = document.getElementById('grid-output');
    if (!output) return;
    output.style.display = 'grid'; output.style.gap = `${gapSize}px`;
    
    if (previewMode === 'mobile') {
        output.style.width = `${(unitSize * 2) + gapSize}px`;
        output.style.gridTemplateColumns = `repeat(2, ${unitSize}px)`;
        output.style.gridAutoRows = `${unitSize}px`;
        output.style.gridAutoFlow = 'row';
    } else {
        output.style.width = 'fit-content';
        output.style.gridTemplateRows = `repeat(${pcGridRows}, ${unitSize}px)`;
        output.style.gridAutoColumns = `${unitSize}px`;
        output.style.gridAutoFlow = 'column';
    }
    output.innerHTML = '';
    
    currentLayout.forEach((item, i) => {
        const slot = document.createElement('div');
        slot.className = "relative overflow-hidden rounded-[1rem] border-2 border-slate-400 bg-slate-100";
        slot.style.gridColumn = `span ${item.w}`; slot.style.gridRow = `span ${item.h}`;
        slot.style.backgroundColor = item.color;
        if (item.img) {
            const img = document.createElement('img');
            img.src = item.img; img.className = "absolute inset-0 w-full h-full object-cover pointer-events-none";
            slot.appendChild(img);
        }
        output.appendChild(slot);
    });

    textObjects.forEach((item, i) => {
        const textEl = document.createElement('div');
        textEl.className = "absolute z-30 cursor-move select-none active:scale-110 transition-transform group";
        textEl.style.left = `${item.posX}%`; textEl.style.top = `${item.posY}%`;
        textEl.style.transform = `translate(-${item.posX}%, -${item.posY}%) rotate(${item.rotation || 0}deg)`;
        textEl.onmousedown = (e) => window.startDrag(i, e);
        
        let stroke = item.hasStroke ? `text-shadow: -${item.strokeWidth}px -${item.strokeWidth}px 0 ${item.strokeColor}, ${item.strokeWidth}px -${item.strokeWidth}px 0 ${item.strokeColor}, -${item.strokeWidth}px ${item.strokeWidth}px 0 ${item.strokeColor}, ${item.strokeWidth}px ${item.strokeWidth}px 0 ${item.strokeColor};` : '';

        textEl.innerHTML = `<span style="color: ${item.textColor}; background-color: ${item.bgColor}; font-size: ${item.fontSize}px; font-weight: ${item.fontWeight}; font-family: ${item.fontFamily}; opacity: ${item.textOpacity}; letter-spacing: ${item.letterSpacing}px; font-style: ${item.isItalic ? 'italic' : 'normal'}; text-decoration: ${item.isUnderline ? 'underline' : 'none'}; ${stroke} padding: 8px; border-radius: 8px; display: inline-block; white-space: nowrap;">${item.content}</span>`;
        output.appendChild(textEl);
    });

    const btnMobile = document.getElementById('btn-mobile');
    const btnPc = document.getElementById('btn-pc');
    if(btnMobile && btnPc) {
        btnMobile.className = previewMode === 'mobile' ? 'btn-view-toggle bg-indigo-600 text-white shadow-lg' : 'btn-view-toggle text-slate-400';
        btnPc.className = previewMode === 'pc' ? 'btn-view-toggle bg-indigo-600 text-white shadow-lg' : 'btn-view-toggle text-slate-400';
    }
}

function renderEditor() {
    const editor = document.getElementById('editor-panel');
    const patternArea = document.getElementById('pattern-area');
    if (!editor || !patternArea) return;

    patternArea.innerHTML = Object.keys(patterns).map(id => `
        <button onclick="window.applyPattern(${id})" class="aspect-square rounded-xl flex items-center justify-center text-[10px] font-black transition-all ${currentPatternId == id ? 'bg-indigo-600 text-white shadow-lg' : 'bg-white border border-slate-100 text-slate-300'}">P${id}</button>
    `).join('');

    editor.innerHTML = `
        <div class="mb-4 bg-white p-6 rounded-[2rem] border shadow-sm">
            <span class="text-[10px] font-black text-slate-400 block mb-3 uppercase tracking-widest text-center">1. 슬롯 추가</span>
            <div class="flex gap-2">
                <button onclick="window.addGridSlot('square')" class="flex-grow bg-indigo-600 text-white py-2 rounded-xl text-[10px] font-black">1x1</button>
                <button onclick="window.addGridSlot('rect-h')" class="flex-grow bg-indigo-600 text-white py-2 rounded-xl text-[10px] font-black">2x1</button>
                <button onclick="window.addGridSlot('rect-v')" class="flex-grow bg-indigo-600 text-white py-2 rounded-xl text-[10px] font-black">1x2</button>
            </div>
        </div>
    `;

    currentLayout.forEach((slot, i) => {
        const div = document.createElement('div');
        div.className = "mb-2 bg-slate-50 p-4 rounded-xl border";
        div.innerHTML = `
            <div class="flex justify-between items-center mb-2">
                <span class="text-[9px] font-black text-slate-400 uppercase">SLOT ${i+1} (${slot.w}x${slot.h})</span>
                <button onclick="window.removeGridSlot(${i})" class="text-[9px] text-red-400 font-bold">삭제</button>
            </div>
            <div class="flex gap-2">
                <input type="text" value="${slot.img.startsWith('data:') ? '로컬 이미지' : slot.img}" oninput="window.updateSlotProp(${i}, 'img', this.value)" class="flex-grow text-[10px] p-2 border rounded-lg" />
                <label class="bg-white border p-2 rounded-lg cursor-pointer">📂<input type="file" class="hidden" accept="image/*" onchange="window.handleFileUpload(${i}, event)" /></label>
                <input type="color" value="${slot.color}" oninput="window.updateSlotProp(${i}, 'color', this.value)" class="w-8 h-8 p-0 border-none bg-transparent" />
            </div>
        `;
        editor.appendChild(div);
    });

    const tH = document.createElement('div');
    tH.className = "flex justify-between items-center my-6 px-2";
    tH.innerHTML = `<span class="text-[10px] font-black text-slate-400 uppercase tracking-widest">2. 타이포그래피 레이어</span>
                    <button onclick="window.addTextObject()" class="bg-slate-900 text-white px-4 py-2 rounded-xl text-[10px] font-black shadow-lg">+ 추가</button>`;
    editor.appendChild(tH);

    textObjects.forEach((txt, i) => {
        const div = document.createElement('div');
        div.className = "mb-4 bg-white p-5 rounded-2xl border shadow-sm";
        div.innerHTML = `
            <div class="flex justify-between items-center mb-4 pb-2 border-b">
                <span class="text-[11px] font-black text-indigo-600">TEXT LAYER ${i+1}</span>
                <button onclick="window.removeTextObject(${i})" class="text-[10px] text-red-500 font-bold">삭제</button>
            </div>
            <input type="text" value="${txt.content}" oninput="window.updateTextProp(${i}, 'content', this.value)" class="w-full text-sm p-3 bg-slate-50 rounded-xl font-bold mb-4 border-none outline-none" />
            <div class="grid grid-cols-2 gap-3 mb-4">
                <select onchange="window.updateTextProp(${i}, 'fontFamily', this.value)" class="w-full text-[10px] p-2 bg-slate-50 rounded-lg">
                    ${fontOptions.map(f => `<option value="${f.value}" ${txt.fontFamily === f.value ? 'selected' : ''}>${f.name}</option>`).join('')}
                </select>
                <div class="flex gap-1 justify-center">
                    <input type="color" value="${txt.textColor}" oninput="window.updateTextProp(${i}, 'textColor', this.value)" class="w-8 h-8" />
                    <input type="color" value="${txt.bgColor === 'transparent' ? '#ffffff' : txt.bgColor}" oninput="window.updateTextProp(${i}, 'bgColor', this.value)" class="w-8 h-8" />
                </div>
            </div>
            <div class="grid grid-cols-2 gap-x-4 gap-y-3">
                <div class="space-y-1"><span class="text-[8px] text-slate-400">크기: ${txt.fontSize}px</span><input type="range" min="10" max="150" value="${txt.fontSize}" oninput="window.updateTextProp(${i}, 'fontSize', parseInt(this.value))" class="w-full h-1" /></div>
                <div class="space-y-1"><span class="text-[8px] text-slate-400">회전: ${txt.rotation}°</span><input type="range" min="-180" max="180" value="${txt.rotation}" oninput="window.updateTextProp(${i}, 'rotation', parseInt(this.value))" class="w-full h-1" /></div>
                <div class="space-y-1"><span class="text-[8px] text-slate-400">자간: ${txt.letterSpacing}px</span><input type="range" min="-5" max="30" value="${txt.letterSpacing}" oninput="window.updateTextProp(${i}, 'letterSpacing', parseInt(this.value))" class="w-full h-1" /></div>
                <div class="space-y-1"><span class="text-[8px] text-slate-400">투명도: ${Math.round(txt.textOpacity*100)}%</span><input type="range" min="0" max="1" step="0.1" value="${txt.textOpacity}" oninput="window.updateTextProp(${i}, 'textOpacity', parseFloat(this.value))" class="w-full h-1" /></div>
            </div>
        `;
        editor.appendChild(div);
    });
}

function showToast(msg, type = "success") {
    const t = document.getElementById('toast');
    if (!t) return;
    t.innerText = msg;
    t.className = `fixed top-10 left-1/2 -translate-x-1/2 px-8 py-3 rounded-full text-xs font-bold z-[100] shadow-2xl transition-all duration-300 ${type === 'success' ? 'bg-slate-900 text-white' : 'bg-red-600 text-white'}`;
    t.style.opacity = '1'; t.style.visibility = 'visible';
    setTimeout(() => { t.style.opacity = '0'; t.style.visibility = 'hidden'; }, 3000);
}

// 6. 인증 상태 감시 및 초기 로드
onAuthStateChanged(auth, (u) => { 
    user = u; 
    const status = document.getElementById('auth-status');
    
    if (user) {
        // [보안] 특정 관리자 이메일 확인
        if (user.email === "inoo9973@gmail.com") {
            if(status) status.innerText = `ADMIN: ${user.displayName}`;
            loadLatestData(); 
        } else {
            if(status) status.innerText = "접근 권한이 없습니다.";
            showToast("관리자 계정으로 로그인하세요.", "error");
        }
    } else {
        if(status) status.innerText = "로그인이 필요합니다.";
    }
});

export default { init: () => console.log("LIFIT Official Engine Ready") };