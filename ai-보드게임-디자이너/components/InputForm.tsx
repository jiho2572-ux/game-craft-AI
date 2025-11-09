import React, { useState } from 'react';
import type { UserInput } from '../types';
import Spinner from './Spinner';
import { generateRandomPrompt } from '../services/geminiService';
import { SparklesIcon } from './icons';

interface InputFormProps {
    onStart: (data: UserInput) => void;
    isLoading: boolean;
}

const InputForm: React.FC<InputFormProps> = ({ onStart, isLoading }) => {
    const [prompt, setPrompt] = useState('');
    const [isRandomLoading, setIsRandomLoading] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (prompt.trim()) {
            onStart({ prompt });
        }
    };
    
    const handleRandom = async () => {
        setIsRandomLoading(true);
        try {
            const randomPrompt = await generateRandomPrompt();
            setPrompt(randomPrompt);
        } catch (e) {
            console.error("Failed to get random prompt", e);
            setPrompt('고양이들이 운영하는 마법 약초 가게');
        } finally {
           setIsRandomLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-8 animate-fade-in text-center">
            <div>
                <h2 className="text-4xl font-extrabold mb-2">
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-500">
                        어떤 게임을 만들고 싶으신가요?
                    </span>
                </h2>
                <p className="text-lg text-slate-300">만들고 싶은 게임을 자유롭게 설명해주세요. AI가 아이디어를 구체화해 드립니다.</p>
            </div>
            
            <div className="bg-slate-800/50 p-6 rounded-2xl border border-slate-700">
                <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    rows={4}
                    className="w-full bg-slate-700 border border-slate-600 rounded-lg p-4 text-lg focus:ring-2 focus:ring-cyan-500 transition-colors placeholder:text-slate-400"
                    placeholder="상세할수록 좋습니다. 좋아하는 게임, 원하는 테마나 메커니즘을 자유롭게 적어주세요. 예: '테라포밍 마스'의 엔진 빌딩과 '카탄'의 자원 관리를 결합한, 문명 발전 테마의 게임"
                />
            </div>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                <button 
                    type="submit" 
                    disabled={isLoading || isRandomLoading || !prompt.trim()}
                    className="w-full sm:w-auto bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold py-3 px-8 rounded-lg text-lg transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                    {isLoading ? (
                        <>
                            <Spinner size="h-5 w-5 mr-2" />
                            생성 중...
                        </>
                    ) : (
                        'AI로 게임 아이디어 생성하기'
                    )}
                </button>
                <button 
                    type="button" 
                    onClick={handleRandom}
                    disabled={isLoading || isRandomLoading}
                    className="w-full sm:w-auto bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 px-6 rounded-lg text-lg transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                    {isRandomLoading ? (
                        <>
                            <Spinner size="h-5 w-5" />
                        </>
                    ) : (
                        <>
                            <SparklesIcon />
                            <span>랜덤 아이디어</span>
                        </>
                    )}
                </button>
            </div>
        </form>
    );
};

export default InputForm;