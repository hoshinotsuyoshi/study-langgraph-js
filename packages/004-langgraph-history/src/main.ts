import { StateGraph, Annotation, MemorySaver } from "@langchain/langgraph";

// メッセージの型定義
type Message = {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  importance?: number; // 重要度（オプション）
};

// 会話状態の定義
const ConversationState = Annotation.Root({
  // 完全な履歴（保存用）
  fullHistory: Annotation<Message[]>({
    reducer: (prev, next) => [...prev, ...next],
    default: () => [],
  }),
  
  // フィルタ済み履歴（LLM送信用）
  filteredHistory: Annotation<Message[]>({
    reducer: (_, next) => next, // 常に置き換え
    default: () => [],
  }),
  
  // 統計情報
  messageCount: Annotation<number>,
  totalTokens: Annotation<number>,
  lastSummaryAt: Annotation<number>,
});

// 履歴フィルタリング戦略
class HistoryManager {
  // 戦略1: 最新N件のみ保持
  static keepRecent(messages: Message[], maxCount: number = 10): Message[] {
    console.log(`📝 戦略: 最新${maxCount}件を保持`);
    return messages.slice(-maxCount);
  }
  
  // 戦略2: 重要度でフィルタ
  static filterByImportance(messages: Message[], threshold: number = 5): Message[] {
    console.log(`⭐ 戦略: 重要度${threshold}以上を保持`);
    const important = messages.filter(m => (m.importance || 0) >= threshold);
    const recent = messages.slice(-5); // 最新5件は必ず含める
    
    // 重要メッセージと最新メッセージを結合（重複排除）
    const combined = [...important];
    recent.forEach(msg => {
      if (!combined.includes(msg)) {
        combined.push(msg);
      }
    });
    
    return combined;
  }
  
  // 戦略3: トークン数で制限
  static limitByTokens(messages: Message[], maxTokens: number = 1000): Message[] {
    console.log(`📊 戦略: 最大${maxTokens}トークンに制限`);
    let tokenCount = 0;
    const result: Message[] = [];
    
    // 後ろから追加していく（新しいものを優先）
    for (let i = messages.length - 1; i >= 0; i--) {
      const estimatedTokens = messages[i].content.length / 4; // 簡易推定
      if (tokenCount + estimatedTokens > maxTokens) break;
      
      result.unshift(messages[i]);
      tokenCount += estimatedTokens;
    }
    
    return result;
  }
  
  // 戦略4: 要約を作成
  static async createSummary(messages: Message[]): Promise<Message> {
    console.log("📋 戦略: 古い会話を要約");
    
    // 実際のLLM呼び出しをシミュレート
    const oldMessages = messages.slice(0, -10);
    const topics = new Set(oldMessages.map(() => 
      ["天気", "プログラミング", "料理", "旅行"][Math.floor(Math.random() * 4)]
    ));
    
    return {
      role: "system",
      content: `[要約] 過去の会話で話題: ${Array.from(topics).join(", ")}。計${oldMessages.length}件のメッセージ。`,
      timestamp: new Date().toISOString(),
      importance: 8,
    };
  }
}

// ユーザー入力を処理するノード
const processUserInput = async (state: typeof ConversationState.State) => {
  const userMessage: Message = {
    role: "user",
    content: `質問 #${state.messageCount + 1}`,
    timestamp: new Date().toISOString(),
    importance: Math.floor(Math.random() * 10), // ランダムな重要度
  };
  
  console.log(`\n👤 ユーザー: ${userMessage.content} (重要度: ${userMessage.importance})`);
  
  return {
    fullHistory: [userMessage],
    messageCount: state.messageCount + 1,
  };
};

// 履歴をフィルタリングするノード
const filterHistory = async (state: typeof ConversationState.State) => {
  console.log(`\n🔍 履歴フィルタリング (全${state.fullHistory.length}件)`);
  
  let filtered: Message[] = [];
  
  // メッセージ数に応じて戦略を選択
  if (state.fullHistory.length <= 10) {
    console.log("➡️ 履歴が短いため、全件保持");
    filtered = state.fullHistory;
  } else if (state.fullHistory.length <= 20) {
    filtered = HistoryManager.keepRecent(state.fullHistory, 10);
  } else if (state.fullHistory.length <= 30) {
    filtered = HistoryManager.filterByImportance(state.fullHistory, 6);
  } else {
    // 30件を超えたら要約を作成
    const summary = await HistoryManager.createSummary(state.fullHistory);
    const recent = HistoryManager.keepRecent(state.fullHistory, 8);
    filtered = [summary, ...recent];
  }
  
  console.log(`✅ フィルタ後: ${filtered.length}件`);
  
  return {
    filteredHistory: filtered,
  };
};

// AIが応答するノード（シミュレーション）
const generateResponse = async (state: typeof ConversationState.State) => {
  console.log("\n🤖 AI応答生成");
  console.log(`   送信する履歴: ${state.filteredHistory.length}件`);
  
  // トークン数を計算（簡易）
  const tokens = state.filteredHistory.reduce((sum, msg) => 
    sum + Math.floor(msg.content.length / 4), 0
  );
  console.log(`   推定トークン数: ${tokens}`);
  
  const response: Message = {
    role: "assistant",
    content: `回答 #${state.messageCount}です。履歴${state.filteredHistory.length}件を参照しました。`,
    timestamp: new Date().toISOString(),
    importance: 5,
  };
  
  return {
    fullHistory: [response],
    totalTokens: state.totalTokens + tokens,
  };
};

// 統計を表示するノード
const showStatistics = (state: typeof ConversationState.State) => {
  console.log("\n📊 === 統計情報 ===");
  console.log(`総メッセージ数: ${state.fullHistory.length}`);
  console.log(`累計トークン数: ${state.totalTokens}`);
  
  // コスト推定（GPT-4の料金を仮定）
  const estimatedCost = (state.totalTokens / 1000) * 0.03;
  console.log(`推定API費用: $${estimatedCost.toFixed(4)}`);
  
  // 重要度別の分布
  const importanceDistribution = state.fullHistory.reduce((acc, msg) => {
    const level = msg.importance || 0;
    const key = level >= 7 ? "高" : level >= 4 ? "中" : "低";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  console.log(`重要度分布:`, importanceDistribution);
  
  return {};
};

async function main() {
  console.log("=== 🗂️ 会話履歴管理デモ ===");
  
  const checkpointer = new MemorySaver();
  
  // グラフを構築
  const graph = new StateGraph(ConversationState)
    .addNode("input", processUserInput)
    .addNode("filter", filterHistory)
    .addNode("respond", generateResponse)
    .addNode("stats", showStatistics)
    .addEdge("__start__", "input")
    .addEdge("input", "filter")
    .addEdge("filter", "respond")
    .addEdge("respond", "stats")
    .compile({ checkpointer });
  
  const threadId = "chat-session-001";
  
  // 初期状態
  let state = {
    messageCount: 0,
    totalTokens: 0,
    lastSummaryAt: 0,
  };
  
  console.log("\n--- 会話を開始 ---");
  
  // 15回の会話をシミュレート（メモリ節約のため）
  for (let i = 0; i < 15; i++) {
    if (i === 10) {
      console.log("\n\n🔸 === 10件目: 履歴が蓄積 ===");
    } else if (i === 20) {
      console.log("\n\n🔸 === 20件目: フィルタリング開始 ===");
    } else if (i === 30) {
      console.log("\n\n🔸 === 30件目: 要約作成 ===");
    }
    
    state = await graph.invoke(
      state,
      { configurable: { thread_id: threadId } }
    );
    
    // 5回ごとに区切り
    if ((i + 1) % 5 === 0 && i < 14) {
      console.log("\n--- 継続中... ---");
    }
  }
  
  console.log("\n\n🎯 === 最終結果 ===");
  console.log(`完全履歴: ${state.fullHistory.length}件保持`);
  console.log(`最後のLLM送信: ${state.filteredHistory.length}件のみ`);
  console.log(`削減率: ${Math.round((1 - state.filteredHistory.length / state.fullHistory.length) * 100)}%`);
  
  // 別のスレッドでテスト
  console.log("\n\n--- 別スレッドで新規会話 ---");
  const newSession = await graph.invoke(
    { messageCount: 0, totalTokens: 0, lastSummaryAt: 0 },
    { configurable: { thread_id: "chat-session-002" } }
  );
  console.log("新規セッション:", {
    メッセージ数: newSession.fullHistory.length,
    トークン数: newSession.totalTokens,
  });
  
  // 元のスレッドを確認
  console.log("\n--- 元のスレッドは保持されている ---");
  const originalCheck = await graph.invoke(
    {},
    { configurable: { thread_id: threadId } }
  );
  console.log("元のセッション:", {
    メッセージ数: originalCheck.fullHistory.length,
    累計トークン: originalCheck.totalTokens,
  });
}

main().catch(console.error);