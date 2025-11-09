import React, { useState } from 'react';

const FileContent: React.FC<{ filename: string; content: string; language?: string }> = ({ filename, content, language = 'javascript' }) => {
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(content.trim());
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="mb-4 bg-slate-900/70 rounded-lg border border-slate-700 overflow-hidden">
            <div className="flex justify-between items-center p-2 bg-slate-800">
                <code className="text-sm text-cyan-300">{filename}</code>
                <button onClick={handleCopy} className="text-sm bg-slate-600 hover:bg-slate-500 text-slate-200 px-3 py-1 rounded-md transition-colors">
                    {copied ? '복사 완료!' : '코드 복사'}
                </button>
            </div>
            <pre className="p-4 text-sm overflow-x-auto max-h-80 bg-gray-900">
                <code className={`language-${language}`}>
                    {content.trim()}
                </code>
            </pre>
        </div>
    );
};

const ExportScreen: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const files = {
        'vercel.json': {
            lang: 'json',
            content: `{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}`
        },
        'package.json': {
            lang: 'json',
            content: `{
  "name": "gamecraft-ai-export",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "html2canvas": "^1.4.1",
    "jspdf": "^2.5.1",
    "pako": "^2.1.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  },
  "devDependencies": {
    "@types/pako": "^2.0.3",
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.2.1",
    "autoprefixer": "^10.4.19",
    "postcss": "^8.4.38",
    "tailwindcss": "^3.4.1",
    "typescript": "^5.3.3",
    "vite": "^5.2.0"
  }
}`
        },
        'vite.config.ts': {
            lang: 'typescript',
            content: `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    'process.env': {}
  }
});`
        },
        'tsconfig.json': {
            lang: 'json',
            content: `{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["src"],
  "references": [{ "path": "./tsconfig.node.json" }]
}`
        },
        'tailwind.config.js': {
            lang: 'javascript',
            content: `/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}`
        },
        '.env.local (샘플)': {
            lang: 'bash',
            content: `# 이 파일을 .env.local 이름으로 프로젝트 루트에 생성하세요.
# Google AI Studio에서 발급받은 본인의 API 키를 여기에 붙여넣으세요.
VITE_API_KEY="YOUR_GOOGLE_AI_API_KEY_HERE"`
        },
        'src/services/geminiService.ts (수정된 파일)': {
            lang: 'typescript',
            content: `
// geminiService.ts 파일 상단에 아래 내용을 추가하거나 수정하세요.
// Vercel/Netlify 배포 환경을 위해 API 키 참조 방식을 수정합니다.
const apiKey = import.meta.env.VITE_API_KEY;

if (!apiKey) {
    // 실제 배포 시에는 이 에러 대신 UI에 메시지를 표시하는 것이 좋습니다.
    throw new Error("VITE_API_KEY is not configured in your environment variables.");
}
// GoogleGenAI 인스턴스를 생성할 때 process.env.API_KEY 대신 위에서 정의한 apiKey 변수를 사용하세요.
// 예: const ai = new GoogleGenAI({ apiKey: apiKey });

// --- 기존 geminiService.ts 파일의 나머지 모든 코드를 여기에 붙여넣으세요 ---
// (이하 생략)
`
        }
    };

    return (
        <div 
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 animate-fade-in"
            onClick={onClose}
        >
            <div 
                className="bg-slate-800 rounded-xl shadow-2xl p-6 w-full max-w-4xl border border-slate-700 h-[90vh] flex flex-col"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex-shrink-0">
                    <h3 className="text-2xl font-bold text-cyan-300 mb-2">🚀 외부 사이트로 앱 내보내기</h3>
                    <p className="text-slate-400 mb-4">
                        이 앱을 AI Studio에서 벗어나 Vercel, Netlify 등 원하는 곳에 자신만의 독립 웹사이트로 배포할 수 있습니다.
                    </p>
                </div>

                <div className="flex-grow overflow-y-auto pr-2">
                    <h4 className="font-bold text-lg text-amber-300 mb-2">단계별 배포 가이드 (Vercel 기준)</h4>
                    <ol className="list-decimal list-inside space-y-2 text-slate-300 bg-slate-900/50 p-4 rounded-lg mb-6">
                        <li><strong>새 프로젝트 생성:</strong> 로컬 컴퓨터에 새 폴더를 만들고, 아래 파일들을 그대로 복사하여 저장하세요.</li>
                        <li><strong>GitHub 연동:</strong> 생성한 프로젝트를 GitHub에 새로운 레포지토리로 만들어 업로드하세요.</li>
                        <li><strong>Vercel 프로젝트 만들기:</strong> Vercel에 로그인하여 'Add New... &gt; Project'를 선택하고, 방금 만든 GitHub 레포지토리를 import 하세요.</li>
                        <li><strong>환경 변수 설정:</strong> Vercel 프로젝트의 'Settings &gt; Environment Variables' 메뉴에서, 변수 이름(KEY)을 <code>VITE_API_KEY</code>로, 값(VALUE)에 본인의 Google AI Studio API 키를 입력하고 저장하세요.</li>
                        <li><strong>배포:</strong> 'Deploy' 버튼을 누르면 잠시 후 빌드와 배포가 자동으로 완료되며, 나만의 독립 웹사이트 주소가 생성됩니다.</li>
                    </ol>


                    <h4 className="font-bold text-lg text-cyan-300 mb-2">필요한 파일 코드</h4>
                    <p className="text-slate-400 mb-4">
                        아래 코드를 복사하여 해당하는 이름의 파일을 만드세요. <strong className="text-amber-400">'geminiService.ts'는 기존 코드에서 API 키 부분만 수정해야 합니다.</strong>
                    </p>
                    
                    {Object.entries(files).map(([filename, data]) => (
                        <FileContent key={filename} filename={filename} content={data.content} language={data.lang} />
                    ))}
                    
                    <div className="bg-green-900/50 border border-green-700 p-4 rounded-lg">
                        <h4 className="font-bold text-lg text-green-300 mb-2">나머지 파일들</h4>
                        <p className="text-green-300">
                            위에 언급되지 않은 나머지 파일들 (<code>index.html</code>, <code>App.tsx</code>, <code>types.ts</code>, <code>constants.ts</code> 및 <code>components</code> 폴더 안의 모든 파일)은 **수정 없이 그대로** 프로젝트의 <code>src</code> 폴더와 각 하위 폴더에 복사하여 사용하시면 됩니다.
                        </p>
                    </div>

                </div>

                <div className="text-right mt-6 flex-shrink-0">
                    <button
                        onClick={onClose}
                        className="bg-slate-600 hover:bg-slate-500 text-white font-semibold py-2 px-6 rounded-lg"
                    >
                        닫기
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ExportScreen;
