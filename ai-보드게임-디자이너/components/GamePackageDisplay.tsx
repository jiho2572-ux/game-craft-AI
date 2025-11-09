import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { GamePackage, ChatMessage, CsvDump, CompetitiveAnalysis } from '../types';
import { streamGameModification, generateImages } from '../services/geminiService';

import SectionCard from './SectionCard';
import RadarChart from './RadarChart';
import Spinner from './Spinner';
import ExportScreen from './ExportScreen';
import { 
    DocumentTextIcon, CollectionIcon, ChartBarIcon, LayersIcon, SparklesIcon, 
    SendIcon, DownloadIcon, ShareAppIcon, MagicIcon 
} from './icons';

interface GamePackageDisplayProps {
    initialGamePackage: GamePackage;
    onBack: () => void;
    onShare: (gamePackage: GamePackage) => void;
}

const GamePackageDisplay: React.FC<GamePackageDisplayProps> = ({ initialGamePackage, onBack, onShare }) => {
    const [gamePackage, setGamePackage] = useState<GamePackage>(initialGamePackage);
    const [activeTab, setActiveTab] = useState('meta');
    const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
    const [chatInput, setChatInput] = useState('');
    const [isModifying, setIsModifying] = useState(false);
    const [isGeneratingImages, setIsGeneratingImages] = useState(false);
    const [showExport, setShowExport] = useState(false);
    const chatContainerRef = useRef<HTMLDivElement>(null);
    const bottomOfChatRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        bottomOfChatRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatHistory]);

    const handleChatSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!chatInput.trim() || isModifying) return;

        const userMessage: ChatMessage = { sender: 'user', text: chatInput };
        setChatHistory(prev => [...prev, userMessage]);
        const currentInput = chatInput;
        setChatInput('');
        setIsModifying(true);

        const aiMessage: ChatMessage = { sender: 'ai', text: '' };
        setChatHistory(prev => [...prev, aiMessage]);

        let responseBuffer = '';
        let jsonStarted = false;
        let streamedText = '';

        try {
            await streamGameModification(gamePackage, currentInput, (chunk) => {
                responseBuffer += chunk;
                
                if (!jsonStarted && responseBuffer.includes('```json')) {
                    jsonStarted = true;
                }
                
                if (!jsonStarted) {
                    streamedText += chunk;
                     setChatHistory(prev => {
                        const newHistory = [...prev];
                        const lastMessage = newHistory[newHistory.length - 1];
                        if (lastMessage) lastMessage.text = streamedText;
                        return newHistory;
                    });
                }
            });

            const jsonMatch = responseBuffer.match(/```json\s*([\s\S]*?)\s*```/);
            if (jsonMatch && jsonMatch[1]) {
                const newPackageCandidate = JSON.parse(jsonMatch[1]);
                
                // CRITICAL FIX: Ensure the parsed JSON is a valid, non-array object before updating state.
                if (typeof newPackageCandidate === 'object' && newPackageCandidate !== null && !Array.isArray(newPackageCandidate)) {
                    setGamePackage(newPackageCandidate as GamePackage);
                    setChatHistory(prev => {
                        const newHistory = [...prev];
                        const lastMessage = newHistory[newHistory.length - 1];
                        if (lastMessage) lastMessage.text = "게임 디자인이 성공적으로 업데이트되었습니다! 변경 사항을 확인해보세요.";
                        return newHistory;
                    });
                } else {
                    // Handle cases where AI returns an array or something other than an object
                    throw new Error("AI가 유효한 게임 패키지 객체를 반환하지 않았습니다.");
                }
            } else {
                 setChatHistory(prev => {
                    const newHistory = [...prev];
                    const lastMessage = newHistory[newHistory.length - 1];
                    if (lastMessage) lastMessage.text = "AI 응답에서 유효한 JSON 객체를 찾지 못했습니다. 다시 시도해주세요. 응답: " + responseBuffer.slice(0, 500);
                    return newHistory;
                });
            }

        } catch (error: any) {
            console.error("Modification failed:", error);
            setChatHistory(prev => {
                const newHistory = [...prev];
                const lastMessage = newHistory[newHistory.length - 1];
                if(lastMessage) lastMessage.text = `오류가 발생했습니다: ${error.message}`;
                return newHistory;
            });
        } finally {
            setIsModifying(false);
        }
    };
    
    const handleGenerateImages = async () => {
        if (!gamePackage.imagePrompts || gamePackage.imagePrompts.length === 0) {
            alert("이미지를 생성할 프롬프트가 없습니다.");
            return;
        }
        setIsGeneratingImages(true);
        try {
            const generatedImages = await generateImages(gamePackage.imagePrompts);
            setGamePackage(prev => ({
                ...prev,
                images: [...(prev.images || []), ...generatedImages].filter((v,i,a)=>a.findIndex(t=>(t.target === v.target))===i) // Avoid duplicates
            }));
        } catch (error) {
            console.error("Failed to generate images:", error);
            alert("이미지 생성 중 오류가 발생했습니다.");
        } finally {
            setIsGeneratingImages(false);
        }
    };
    
    const downloadCSV = useCallback((dump: CsvDump) => {
        const blob = new Blob([dump.content], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", dump.filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }, []);

    const tabs = [
        { id: 'meta', label: '개요', icon: DocumentTextIcon },
        { id: 'components', label: '구성물', icon: CollectionIcon },
        { id: 'rules', label: '규칙', icon: LayersIcon },
        { id: 'analysis', label: 'AI 분석', icon: ChartBarIcon },
        { id: 'assets', label: '아트 & 데이터', icon: SparklesIcon },
    ];
    
    const renderTabContent = () => {
        switch (activeTab) {
            case 'meta':
                return gamePackage.meta && (
                    <>
                    <SectionCard title="게임 핵심 정보" subtitle={gamePackage.meta.tagline}>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                            <div className="bg-slate-900/50 p-3 rounded-lg"> <p className="font-semibold text-slate-400">장르</p> <p className="text-slate-200">{gamePackage.meta.genre}</p> </div>
                            <div className="bg-slate-900/50 p-3 rounded-lg"> <p className="font-semibold text-slate-400">테마</p> <p className="text-slate-200">{gamePackage.meta.theme}</p> </div>
                            <div className="bg-slate-900/50 p-3 rounded-lg"> <p className="font-semibold text-slate-400">인원</p> <p className="text-slate-200">{gamePackage.meta.players}</p> </div>
                            <div className="bg-slate-900/50 p-3 rounded-lg"> <p className="font-semibold text-slate-400">플레이 시간</p> <p className="text-slate-200">{gamePackage.meta.playtime}</p> </div>
                            <div className="bg-slate-900/50 p-3 rounded-lg"> <p className="font-semibold text-slate-400">복잡도</p> <p className="text-slate-200">{gamePackage.meta.complexity}</p> </div>
                            <div className="bg-slate-900/50 p-3 rounded-lg"> <p className="font-semibold text-slate-400">주요 메커니즘</p> <p className="text-slate-200">{gamePackage.meta.mechanisms?.join(', ')}</p> </div>
                        </div>
                    </SectionCard>
                    {gamePackage.meta.designerNotes && (
                        <SectionCard title="AI 디자이너 노트: 재미 요소 설계 의도">
                            <p className="text-slate-300 whitespace-pre-wrap leading-relaxed">{gamePackage.meta.designerNotes}</p>
                        </SectionCard>
                    )}
                    {gamePackage.assumptions && (
                        <SectionCard title="AI 디자이너의 설계 가정">
                            <ul className="list-disc list-inside text-slate-300 space-y-2">
                                {(Array.isArray(gamePackage.assumptions) ? gamePackage.assumptions : [gamePackage.assumptions]).map((assumption, i) => <li key={i}>{String(assumption)}</li>)}
                            </ul>
                        </SectionCard>
                    )}
                    </>
                );
            case 'components':
                 return (
                    <SectionCard title="게임 구성물 상세">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm whitespace-nowrap">
                                <thead className="bg-slate-700/50 text-slate-300 uppercase">
                                    <tr>
                                        <th className="p-3">이름</th>
                                        <th className="p-3">타입</th>
                                        <th className="p-3">목적</th>
                                        <th className="p-3">획득/소모</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {Array.isArray(gamePackage.components) && gamePackage.components.map(c => (
                                        <tr key={c.name} className="border-b border-slate-700 align-top">
                                            <td className="p-3 font-semibold text-slate-100">{c.name}</td>
                                            <td className="p-3 text-cyan-300">{c.type}</td>
                                            <td className="p-3 whitespace-normal">{c.purpose}</td>
                                            <td className="p-3 whitespace-normal">
                                                <p><strong className="text-slate-400">획득:</strong> {c.acquisition}</p>
                                                <p><strong className="text-slate-400">소모:</strong> {c.consumption}</p>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </SectionCard>
                );
            case 'rules':
                return (
                    <>
                        {Array.isArray(gamePackage.rules) && gamePackage.rules.map(rule => (
                            <SectionCard key={rule.title} title={rule.title}>
                                <div className="prose prose-sm prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: rule.content.replace(/\n/g, '<br/>') }} />
                                {rule.examples && rule.examples.length > 0 && (
                                    <div className="mt-4 space-y-2">
                                        {rule.examples.map((ex, i) => (
                                            <div key={i} className="bg-slate-900/50 p-3 rounded-lg">
                                                <p className="font-semibold text-slate-300">예시: {ex.situation}</p>
                                                <p className="text-slate-400">&rarr; 결과: {ex.result}</p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </SectionCard>
                        ))}
                        {gamePackage.firstTurnWalkthrough && (
                            <SectionCard title={gamePackage.firstTurnWalkthrough.title}>
                                <div className="prose prose-sm prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: gamePackage.firstTurnWalkthrough.content.replace(/\n/g, '<br/>') }} />
                            </SectionCard>
                        )}
                    </>
                );
            case 'analysis':
                return (
                    <>
                    {gamePackage.aiPlaytestReport && (
                        <SectionCard title="AI 플레이테스트 리포트">
                             <div className="md:flex gap-8">
                                <div className="flex-1">
                                    <h4 className="font-bold text-lg text-amber-300 mb-2">종합 평가</h4>
                                    <p className="mb-4 text-slate-300">{gamePackage.aiPlaytestReport.overallFeedback}</p>

                                    <h4 className="font-bold text-lg text-amber-300 mb-2">강점</h4>
                                    <ul className="list-disc list-inside mb-4 text-slate-300">
                                        {Array.isArray(gamePackage.aiPlaytestReport.strengths) && gamePackage.aiPlaytestReport.strengths.map((s, i) => <li key={i}>{s}</li>)}
                                    </ul>
                                    <h4 className="font-bold text-lg text-amber-300 mb-2">잠재적 이슈 및 제안</h4>
                                     <ul className="list-disc list-inside text-slate-300">
                                        {Array.isArray(gamePackage.aiPlaytestReport.potentialIssues) && gamePackage.aiPlaytestReport.potentialIssues.map((p, i) => <li key={i}><strong>{p.issue}:</strong> {p.suggestion}</li>)}
                                    </ul>
                                </div>
                                {gamePackage.aiPlaytestReport.funFactorAnalysis && <div className="flex-shrink-0 mt-6 md:mt-0"><RadarChart analysis={gamePackage.aiPlaytestReport.funFactorAnalysis} /></div>}
                            </div>
                        </SectionCard>
                    )}
                    {gamePackage.simulationReport && (
                         <SectionCard title="밸런스 시뮬레이션 리포트">
                            <h4 className="font-bold text-lg text-amber-300 mb-2">시뮬레이션 요약</h4>
                            <p className="mb-4 text-slate-300">{gamePackage.simulationReport.summary}</p>
                            <h4 className="font-bold text-lg text-amber-300 mb-2">밸런스 튜닝 노트</h4>
                            <p className="mb-4 text-slate-300">{gamePackage.simulationReport.balanceNotes}</p>
                            {gamePackage.simulationReport.tables?.map((table, index) => (
                                <div key={index} className="mt-4">
                                    <h5 className="font-semibold text-slate-200 mb-2">{table.title}</h5>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-sm">
                                            <thead className="bg-slate-700/50 text-slate-300">
                                                <tr>{table.data[0].map((header, i) => <th key={i} className="p-2">{header}</th>)}</tr>
                                            </thead>
                                            <tbody>
                                                {table.data.slice(1).map((row, i) => (
                                                    <tr key={i} className="border-b border-slate-700">{row.map((cell, j) => <td key={j} className="p-2">{cell}</td>)}</tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ))}
                         </SectionCard>
                    )}
                    {gamePackage.competitiveAnalysis && (
                        <SectionCard title="경쟁 분석">
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {(Array.isArray(gamePackage.competitiveAnalysis) ? gamePackage.competitiveAnalysis : [gamePackage.competitiveAnalysis]).map((game: CompetitiveAnalysis) => (
                                    <div key={game.name} className="bg-slate-900/50 p-4 rounded-lg">
                                        <h4 className="font-bold text-lg text-slate-200">{game.name} <span className="text-sm font-normal text-slate-400">(BGG 평점: {game.bggRating})</span></h4>
                                        <p className="text-sm mt-2"><strong className="text-slate-400">강점:</strong> {game.strengths}</p>
                                        <p className="text-sm mt-1"><strong className="text-slate-400">우리 게임의 차별점:</strong> {game.ourDifferentiation}</p>
                                    </div>
                                ))}
                            </div>
                        </SectionCard>
                    )}
                    </>
                );
            case 'assets':
                return (
                    <>
                    {gamePackage.launchKit && (
                        <SectionCard title="마케팅 런치킷">
                            <h4 className="font-bold text-lg text-amber-300 mb-2">박스 커버 컨셉</h4>
                            <p className="mb-4 text-slate-300">{gamePackage.launchKit.boxCover.concept}</p>
                             <h4 className="font-bold text-lg text-amber-300 mb-2">박스 소개글</h4>
                            <p className="mb-4 text-slate-300 italic">"{gamePackage.launchKit.boxBlurb}"</p>
                            <h4 className="font-bold text-lg text-amber-300 mb-2">핵심 판매 포인트</h4>
                            <ul className="list-disc list-inside text-slate-300">
                                {(Array.isArray(gamePackage.launchKit.sellingPoints) ? gamePackage.launchKit.sellingPoints : [gamePackage.launchKit.sellingPoints]).map(p => <li key={String(p)}>{String(p)}</li>)}
                            </ul>
                        </SectionCard>
                    )}
                    <SectionCard title="아트 컨셉 및 데이터">
                        <h4 className="font-bold text-lg text-amber-300 mb-2">이미지 에셋</h4>
                        <button onClick={handleGenerateImages} disabled={isGeneratingImages} className="bg-cyan-600 hover:bg-cyan-500 text-white font-bold py-2 px-4 rounded-lg mb-4 flex items-center gap-2">
                            {isGeneratingImages ? <><Spinner size="h-5 w-5"/> 생성 중...</> : '모든 이미지 생성하기'}
                        </button>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                            {Array.isArray(gamePackage.imagePrompts) && gamePackage.imagePrompts.map(p => {
                                const generatedImage = gamePackage.images?.find(img => img.target === p.target);
                                return (
                                    <div key={p.target} className="bg-slate-900/50 rounded-lg p-3 text-center">
                                        <p className="font-semibold text-sm mb-2">{p.target}</p>
                                        {generatedImage ? <img src={`data:image/png;base64,${generatedImage.base64Data}`} alt={p.target} className="w-full h-auto rounded-md object-cover aspect-square"/> : <div className="w-full bg-slate-700 rounded-md flex items-center justify-center aspect-square"><SparklesIcon className="w-8 h-8 text-slate-500"/></div>}
                                    </div>
                                );
                            })}
                        </div>
                        <h4 className="font-bold text-lg text-amber-300 mt-6 mb-2">CSV 데이터 파일</h4>
                        <div className="space-y-2">
                        {Array.isArray(gamePackage.csvDumps) && gamePackage.csvDumps.map(dump => (
                            <div key={dump.filename} className="bg-slate-900/50 p-3 rounded-lg flex justify-between items-center">
                                <p>{dump.filename}</p>
                                <button onClick={() => downloadCSV(dump)} className="bg-slate-600 hover:bg-slate-500 text-white font-semibold py-1 px-3 rounded-lg flex items-center gap-2 text-sm"><DownloadIcon/> 다운로드</button>
                            </div>
                        ))}
                        </div>
                    </SectionCard>
                    </>
                )
            default:
                return null;
        }
    }

    return (
        <div className="animate-fade-in">
             {showExport && <ExportScreen onClose={() => setShowExport(false)} />}
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                 <div className="mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h2 className="text-3xl md:text-4xl font-extrabold text-white">{gamePackage.meta.title}</h2>
                        <p className="text-slate-400 mt-1">{gamePackage.meta.tagline}</p>
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                         <button onClick={onBack} className="bg-slate-700 hover:bg-slate-600 text-white font-semibold py-2 px-4 rounded-lg">&larr; 제안 목록으로</button>
                         <button onClick={() => onShare(gamePackage)} className="bg-slate-700 hover:bg-slate-600 text-white font-semibold p-2 rounded-lg"><ShareAppIcon/></button>
                         <button onClick={() => setShowExport(true)} className="bg-violet-600 hover:bg-violet-500 text-white font-semibold py-2 px-4 rounded-lg">앱 내보내기</button>
                    </div>
                </div>

                <div className="flex flex-col xl:flex-row gap-8">
                     {/* Left/Main Column: Game Package Details */}
                    <div className="w-full xl:w-2/3">
                        <div className="flex items-center border-b border-slate-700 mb-6 overflow-x-auto">
                            {tabs.map(tab => (
                                <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                                    className={`flex items-center gap-2 px-4 py-3 font-semibold border-b-2 transition-colors flex-shrink-0 ${activeTab === tab.id ? 'text-cyan-400 border-cyan-400' : 'text-slate-400 border-transparent hover:text-white'}`}>
                                    <tab.icon className="w-5 h-5"/> {tab.label}
                                </button>
                            ))}
                        </div>
                        <div className="space-y-6">{renderTabContent()}</div>
                    </div>
                    {/* Right/Side Column: Modification Chat */}
                     <div className="w-full xl:w-1/3 bg-slate-800/50 border border-slate-700 rounded-2xl flex flex-col h-[75vh]">
                        <div className="p-4 border-b border-slate-700 flex items-center gap-2">
                           <MagicIcon className="text-cyan-400" />
                           <h3 className="text-lg font-bold">AI 디자이너와 대화하기</h3>
                        </div>
                         <div ref={chatContainerRef} className="flex-grow p-4 overflow-y-auto space-y-4">
                             {chatHistory.length === 0 && <div className="text-center text-slate-400 text-sm p-8">게임 디자인을 수정하고 싶으신가요? <br/> 예: "테마를 우주 탐사로 바꿔줘"</div>}
                            {chatHistory.map((msg, index) => (
                                <div key={index} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-xs md:max-w-sm rounded-xl px-4 py-2 ${msg.sender === 'user' ? 'bg-violet-600' : 'bg-slate-700'}`}>
                                        <p className="text-white whitespace-pre-wrap">{msg.text}</p>
                                    </div>
                                </div>
                            ))}
                            {isModifying && chatHistory[chatHistory.length - 1]?.sender === 'ai' && !chatHistory[chatHistory.length - 1]?.text && <div className="flex justify-start"><div className="bg-slate-700 rounded-xl px-4 py-2"><Spinner size="h-5 w-5"/></div></div>}
                            <div ref={bottomOfChatRef} />
                        </div>
                        <form onSubmit={handleChatSubmit} className="p-4 border-t border-slate-700 flex gap-2">
                             <input type="text" value={chatInput} onChange={e => setChatInput(e.target.value)} placeholder="게임 디자인 수정 요청..." disabled={isModifying} className="w-full bg-slate-700 border border-slate-600 rounded-lg p-2 focus:ring-2 focus:ring-cyan-500"/>
                             <button type="submit" disabled={isModifying || !chatInput.trim()} className="bg-cyan-600 hover:bg-cyan-500 text-white font-bold p-2 rounded-lg disabled:opacity-50"><SendIcon /></button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default GamePackageDisplay;