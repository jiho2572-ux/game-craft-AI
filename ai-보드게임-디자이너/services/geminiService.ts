import { GoogleGenAI } from "@google/genai";
import type { GamePackage, ImagePrompt, ImageAsset, GameProposal, UserInput, Meta } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Generates a random, single-sentence board game prompt.
 */
export async function generateRandomPrompt(): Promise<string> {
    const model = 'gemini-flash-latest';
    const prompt = `독창적이고 흥미로운 보드게임 컨셉 아이디어를 한 문장으로 생성해주세요. 다른 설명 없이, 오직 컨셉 아이디어 문장 하나만 한국어로 응답해야 합니다. 예시: "고양이들이 빵집을 운영하는 아기자기한 협력 게임" 또는 "사이버펑크 세계관의 잠입 추리 게임"`;

    try {
        const response = await ai.models.generateContent({
            model,
            contents: prompt,
        });
        return response.text.trim();
    } catch (e) {
        console.error("Failed to generate random prompt:", e);
        return "화성에서 감자 농사짓는 일꾼 놓기 게임"; // Return a default on failure
    }
}

/**
 * Generates a list of game proposals based on a single user prompt.
 */
export async function generateGameProposals(userInput: UserInput): Promise<GameProposal[]> {
    const model = 'gemini-2.5-pro';

    const prompt = `
[SYSTEM-LEVEL MANDATE: ALL OUTPUT MUST BE IN PERFECT KOREAN. NO ENGLISH KEYWORDS LIKE 'Deck Building' ALLOWED. TRANSLATE ALL MECHANICS AND CONCEPTS TO KOREAN.]

You are a world-class board game designer AI. Your primary task is to ground new ideas in proven successes.
User's Request: "${userInput.prompt}"

Your process is as follows:
1.  **Analyze the Request:** Determine if the user mentioned a specific game, a mechanic, or just a theme.
2.  **Select 6 Unique Inspirations:** For EACH of the 6 proposals you will generate, you MUST select a DIFFERENT, highly-rated, real-world board game as its foundational inspiration.
    *   If the user's prompt is generic (e.g., "덱 빌딩 게임", "판타지 테마 게임"), you must research top-rated games in that category (from BGG Top 100, BoardGameLife community recommendations, etc.) and choose 6 distinct, suitable games.
    *   If the user's prompt mentions a specific game (e.g., "테라포밍 마스 같은 게임"), use that as the primary inspiration for the 'Stable' proposals, but still select other different games as inspiration for the 'Balanced' and 'Experimental' proposals to provide variety.
3.  **Generate 6 Proposals:** Create exactly 6 proposals categorized by creativity, with each one built upon its unique inspirational game.

The categories are:
1.  **Stable (안정형)**: 2 proposals that faithfully interpret the user's request, using the inspirational game as a solid base.
2.  **Balanced (균형형)**: 2 proposals that fuse the core mechanic of the inspirational game with novel twists from the user's prompt.
3.  **Experimental (실험형)**: 2 proposals that use the inspirational game's spirit but push the concept in a highly innovative direction based on the user's prompt.

For each of the 6 proposals, you must provide:
1.  **creativitySource**: The category name in English: "stable", "balanced", or "experimental".
2.  **title**: An evocative and unique title in Korean.
3.  **tagline**: A short, catchy tagline in Korean.
4.  **gameFeel**: A paragraph describing the core emotional experience.
5.  **playerExperience**: CRUCIAL: An intuitive explanation explicitly stating the inspirational game and how its core feel/mechanics are blended with the user's request. (e.g., "이 게임은 '파워그리드'의 경매 시스템을 가져와 사용자의 '마법 학교' 테마에 적용한 느낌입니다."). This field MUST name the inspirational game.
6.  **keyFeatures**: An array of 3-4 bullet points highlighting the most unique aspects.
7.  **mechanics**: An array of core mechanics, translated into Korean.

The output MUST be a single, valid JSON array of 6 objects, with no other text or markdown formatting.
`;

    try {
        const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
            }
        });
        
        const jsonString = response.text;
        const parsedJson = JSON.parse(jsonString);

        // CRITICAL FIX: Handle cases where the AI returns a single object instead of an array.
        const proposalsData = Array.isArray(parsedJson) ? parsedJson : [parsedJson];
        
        const proposals: Omit<GameProposal, 'id' | 'competitiveAnalysis' | 'genres' | 'theme' | 'turnStructure' | 'winningCondition'>[] = proposalsData;
        
        return proposals.map((p, index) => ({ 
            ...p, 
            id: index + 1,
            genres: [], 
            theme: '',
            turnStructure: 'TBD in full generation',
            winningCondition: 'TBD in full generation',
            competitiveAnalysis: { similarGames: [], differentiators: [], inspiration: '' },
        }));
    } catch (e) {
        console.error("Failed to parse game proposals JSON from AI:", e);
        const responseText = (e as any).response?.text || "No response text available.";
        console.error("Received text:", responseText);
        throw new Error("AI로부터 게임 제안을 받아오는 데 실패했습니다. AI의 응답 형식이 올르지 않습니다.");
    }
}

/**
 * Generates a full game package in stages, yielding partial results.
 */
export async function* generateFullGamePackageStream(proposal: GameProposal, userInput: UserInput): AsyncGenerator<Partial<GamePackage>> {
    const model = 'gemini-2.5-pro';

    const stages = [
        {
            keys: ["meta", "assumptions", "components"],
            prompt: `**Stage 1: 핵심 컨셉 및 구성품 상세 설계.**
**[매우 중요]** 게임 제안서의 'playerExperience' 항목에 언급된 게임들(예: '테라포밍 마스', '카탄')의 구성품 목록을 분석하여, 이 게임의 장르와 복잡도에 맞는 **현실적이고 풍부한 양의 구성품**을 설계해야 합니다. 예를 들어, '테라포밍 마스' 같은 전략 게임이라면 최소 150-200장 이상의 **고유한 효과를 가진 카드**를 기획해야 합니다.
1.  **meta**: 게임의 핵심 메타데이터를 정의합니다. 특히, 'designerNotes' 항목에 **'의미있는 결정', '긴장감 아크', '플레이어 주도성', '긍정적 상호작용'** 이라는 4가지 재미 요소를 게임 디자인에 어떻게 녹여낼 것인지에 대한 구체적인 설계 의도를 서술해야 합니다.
2.  **assumptions**: 디자인의 기본 가정을 명시합니다.
3.  **components**: 모든 게임 구성품의 상세 목록을 작성합니다. 각 구성품의 목적과 기능이 위에서 서술한 재미 요소 설계 의도와 어떻게 연결되는지 명확히 해야 합니다. 이 단계에서는 구성품의 개요를 설명하고, **Stage 5에서 생성할 CSV 데이터에 모든 고유한 아이템(카드 200장 등)의 전체 목록이 포함될 것임을 명시**해야 합니다.`
        },
        {
            keys: ["rules", "firstTurnWalkthrough"],
            prompt: `**Stage 2: 규칙서 및 플레이 가이드 집필.**
**[가장 중요한 임무: 규칙의 명확성]** 이 게임의 규칙서는 **생애 처음으로 보드게임을 접하는 사람도 완벽하게 이해할 수 있도록** 작성되어야 합니다. 모호함은 실패입니다.
-   **쉬운 언어:** 전문 용어를 최소화하고, 간결하고 명확한 문장을 사용하세요.
-   **상세한 예시:** 모든 규칙, 액션, 득점 방식에 대해 구체적인 상황 예시를 2-3개 이상 포함하여 설명해야 합니다.
-   **논리적 구조:** 게임 준비부터 단계별 진행, 종료 조건, 최종 점수 계산까지 명확한 흐름으로 구성하세요. 플레이어가 이 규칙서 하나만으로 게임의 모든 것을 배울 수 있어야 합니다.
또한, 신규 플레이어를 위한 상세한 첫 턴 가이드를 작성합니다.`
        },
        {
            keys: ["keyToVictory", "gameSummaryCard", "aiPlaytestReport"],
            prompt: `**Stage 3: 전략 가이드 및 AI 플레이테스트 검증.**
1.  **keyToVictory**: 승리를 위한 핵심 전략을 제시합니다.
2.  **gameSummaryCard**: 빠른 참조를 위한 요약 카드를 만듭니다.
3.  **aiPlaytestReport**: AI가 가상 플레이를 통해 **Stage 1에서 설정한 재미 요소 설계 의도가 성공적으로 구현되었는지 검증**하는 리포트를 작성합니다. 리포트에는 종합 피드백, 잠재적 이슈, 강점과 함께 'Fun Factor Analysis'가 포함되어야 합니다. 이 분석은 '의미있는 결정', '긴장감 아크', '플레이어 주도성', '긍정적 상호작용' 4가지 항목에 대해 1-10점 척도로 점수를 매기고, 그 점수가 나온 이유를 초기 설계 의도와 비교하여 구체적으로 서술해야 합니다.`
        },
        {
            keys: ["simulationReport", "competitiveAnalysis"],
            prompt: `**Stage 4: AI 밸런스 시뮬레이션 및 경쟁 분석.**
**[매우 중요]** 게임의 밸런스를 심층적으로 분석하는 시뮬레이션 리포트를 작성합니다. 만약 게임에 '테라포밍 마스'의 기업처럼 비대칭적인 진영/캐릭터/능력이 있다면, 반드시 이들 간의 밸런스를 중점적으로 분석해야 합니다. 시뮬레이션 방법론, 결과 요약, 주요 전략 설명, 승률 비교 테이블, 그리고 구체적인 밸런스 조정 제안을 포함해야 합니다. 또한, 시중의 유사한 인기 보드게임 2-3개와 비교하여 우리 게임의 강점과 차별점을 분석하는 경쟁 분석 자료를 만듭니다.`
        },
        {
            keys: ["launchKit", "csvDumps", "imagePrompts"],
            prompt: `**Stage 5: 최종 패키지 및 마케팅 자료 생성.**
**[데이터 무결성 확인]** 게임에 필요한 모든 카드, 타일 등의 데이터를 **완전하고 누락 없는 CSV 파일 형식**으로 생성해야 합니다. 만약 Stage 1에서 200장의 고유한 카드를 기획했다면, 이 CSV 파일은 헤더를 제외하고 정확히 200개의 행을 가져야 하며, 각 행은 카드의 이름, 비용, 효과 등 모든 세부 정보를 포함해야 합니다.
-   **launchKit**: 매력적인 박스 커버 컨셉, 박스 뒷면 소개글(blurb), 핵심 판매 포인트를 포함한 런치킷을 제작합니다.
-   **imagePrompts**: 주요 게임 아트 에셋(카드, 보드, 박스 커버 등)을 위한 상세하고 예술적인 AI 이미지 생성 프롬프트를 만듭니다.`
        },
    ];

    let fullPackage: Partial<GamePackage> = { meta: { title: proposal.title } as Meta };

    for (const stage of stages) {
        const currentPrompt = `
[SYSTEM-LEVEL MANDATE: ALL OUTPUT MUST BE IN PERFECT, PROFESSIONAL KOREAN. YOUR RESPONSE MUST BE A SINGLE, VALID, COMPLETE JSON OBJECT AND NOTHING ELSE. NO MARKDOWN, NO EXPLANATIONS.]
You are a world-class board game designer AI, generating a complete, professional-level game package step-by-step for the game "${proposal.title}".
The initial user prompt was: "${userInput.prompt}".
The selected proposal was: ${JSON.stringify(proposal, null, 2)}
Current Game Package state: ${JSON.stringify(fullPackage, null, 2)}

Your current task: **${stage.prompt}**

You must output a single, valid JSON object for this stage containing ONLY the keys: ${stage.keys.join(', ')}. The JSON must be complete and syntactically perfect. Do not add any explanatory text before or after the JSON.
`;
        try {
            const response = await ai.models.generateContent({
                model,
                contents: currentPrompt,
                config: {
                    responseMimeType: "application/json",
                }
            });
            const jsonString = response.text.trim();
            // Added a secondary check to ensure the response is a parsable object.
            let stageResult;
            try {
                 stageResult = JSON.parse(jsonString);
            } catch(jsonError) {
                console.error(`JSON Parsing failed for stage: ${stage.keys.join(', ')}`, jsonError);
                console.error("Received non-JSON string:", jsonString);
                throw new Error(`AI가 잘못된 형식의 응답을 반환했습니다.`);
            }

            fullPackage = { ...fullPackage, ...stageResult };
            yield stageResult;
        } catch (error) {
            console.error(`Error processing stage for keys ${stage.keys.join(', ')}:`, error);
            const responseText = (error as any).response?.text || (error as any).message || "No response text available.";
            console.error("Received text/error:", responseText);
            throw new Error(`게임 패키지 생성 중 오류가 발생했습니다 (단계: ${stage.keys.join(', ')}).`);
        }
    }
}


/**
 * Streams modifications to a game package based on user chat input.
 */
export async function streamGameModification(
    gamePackage: GamePackage,
    chatInput: string,
    onChunk: (chunk: string) => void
): Promise<void> {
    const model = 'gemini-2.5-pro';
    const prompt = `
[SYSTEM-LEVEL MANDATE: ALL OUTPUT MUST BE IN PERFECT KOREAN. YOUR *ONLY* RESPONSE MUST BE A SINGLE MARKDOWN CODE BLOCK CONTAINING THE COMPLETE, UPDATED JSON. 
CRITICAL: Your entire response MUST start with \`\`\`json and end with \`\`\`. There should be absolutely no other text, greetings, or explanations outside of this markdown code block. Ensure the JSON is 100% valid and complete.]
You are an expert board game designer AI. A user has requested a modification to the existing game design.
Your task is to apply the requested changes logically and consistently across the ENTIRE game package.
You MUST return the COMPLETE, UPDATED game design package as a single JSON object inside a markdown code block.

Original Game Package:
${JSON.stringify(gamePackage, null, 2)}

User's Modification Request:
"${chatInput}"
`;

    const responseStream = await ai.models.generateContentStream({
        model,
        contents: prompt,
    });

    for await (const chunk of responseStream) {
        onChunk(chunk.text);
    }
}

/**
 * Generates images based on a list of prompts.
 */
export async function generateImages(prompts: ImagePrompt[]): Promise<ImageAsset[]> {
    const model = 'imagen-4.0-generate-001';
    
    const imagePromises = prompts.map(async (imagePrompt) => {
        try {
            const response = await ai.models.generateImages({
                model,
                prompt: imagePrompt.prompt,
                config: {
                    numberOfImages: 1,
                    outputMimeType: 'image/png',
                },
            });

            const base64ImageBytes = response.generatedImages[0].image.imageBytes;
            return {
                target: imagePrompt.target,
                base64Data: base64ImageBytes,
            };
        } catch (error) {
            console.error(`Failed to generate image for prompt: "${imagePrompt.prompt}"`, error);
            return null;
        }
    });

    const results = await Promise.all(imagePromises);
    return results.filter((image): image is ImageAsset => image !== null);
}