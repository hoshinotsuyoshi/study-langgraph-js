import { Annotation, MemorySaver, StateGraph } from "@langchain/langgraph"

// メッセージの型定義
type Message = {
  role: "user" | "assistant" | "system"
  content: string
  timestamp: string
  importance?: number // 重要度（オプション）
}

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
})

// 履歴フィルタリング戦略
class HistoryManager {
  // 戦略1: 最新N件のみ保持
  static keepRecent(messages: Message[], maxCount = 10): Message[] {
    return messages.slice(-maxCount)
  }

  // 戦略2: 重要度でフィルタ
  static filterByImportance(messages: Message[], threshold = 5): Message[] {
    const important = messages.filter((m) => (m.importance || 0) >= threshold)
    const recent = messages.slice(-5) // 最新5件は必ず含める

    // 重要メッセージと最新メッセージを結合（重複排除）
    const combined = [...important]
    recent.forEach((msg) => {
      if (!combined.includes(msg)) {
        combined.push(msg)
      }
    })

    return combined
  }

  // 戦略3: トークン数で制限
  static limitByTokens(messages: Message[], maxTokens = 1000): Message[] {
    let tokenCount = 0
    const result: Message[] = []

    // 後ろから追加していく（新しいものを優先）
    for (let i = messages.length - 1; i >= 0; i--) {
      const estimatedTokens = messages[i].content.length / 4 // 簡易推定
      if (tokenCount + estimatedTokens > maxTokens) break

      result.unshift(messages[i])
      tokenCount += estimatedTokens
    }

    return result
  }

  // 戦略4: 要約を作成
  static async createSummary(messages: Message[]): Promise<Message> {
    // 実際のLLM呼び出しをシミュレート
    const oldMessages = messages.slice(0, -10)
    const topics = new Set(
      oldMessages.map(
        () =>
          ["天気", "プログラミング", "料理", "旅行"][
            Math.floor(Math.random() * 4)
          ],
      ),
    )

    return {
      role: "system",
      content: `[要約] 過去の会話で話題: ${Array.from(topics).join(", ")}。計${oldMessages.length}件のメッセージ。`,
      timestamp: new Date().toISOString(),
      importance: 8,
    }
  }
}

// ユーザー入力を処理するノード
const processUserInput = async (state: typeof ConversationState.State) => {
  const userMessage: Message = {
    role: "user",
    content: `質問 #${state.messageCount + 1}`,
    timestamp: new Date().toISOString(),
    importance: Math.floor(Math.random() * 10), // ランダムな重要度
  }

  return {
    fullHistory: [userMessage],
    messageCount: state.messageCount + 1,
  }
}

// 履歴をフィルタリングするノード
const filterHistory = async (state: typeof ConversationState.State) => {
  let filtered: Message[] = []

  // メッセージ数に応じて戦略を選択
  if (state.fullHistory.length <= 10) {
    filtered = state.fullHistory
  } else if (state.fullHistory.length <= 20) {
    filtered = HistoryManager.keepRecent(state.fullHistory, 10)
  } else if (state.fullHistory.length <= 30) {
    filtered = HistoryManager.filterByImportance(state.fullHistory, 6)
  } else {
    // 30件を超えたら要約を作成
    const summary = await HistoryManager.createSummary(state.fullHistory)
    const recent = HistoryManager.keepRecent(state.fullHistory, 8)
    filtered = [summary, ...recent]
  }

  return {
    filteredHistory: filtered,
  }
}

// AIが応答するノード（シミュレーション）
const generateResponse = async (state: typeof ConversationState.State) => {
  // トークン数を計算（簡易）
  const tokens = state.filteredHistory.reduce(
    (sum, msg) => sum + Math.floor(msg.content.length / 4),
    0,
  )

  const response: Message = {
    role: "assistant",
    content: `回答 #${state.messageCount}です。履歴${state.filteredHistory.length}件を参照しました。`,
    timestamp: new Date().toISOString(),
    importance: 5,
  }

  return {
    fullHistory: [response],
    totalTokens: state.totalTokens + tokens,
  }
}

// 統計を表示するノード
const showStatistics = (state: typeof ConversationState.State) => {
  // コスト推定（GPT-4の料金を仮定）
  const _estimatedCost = (state.totalTokens / 1000) * 0.03

  // 重要度別の分布
  const _importanceDistribution = state.fullHistory.reduce(
    (acc, msg) => {
      const level = msg.importance || 0
      const key = level >= 7 ? "高" : level >= 4 ? "中" : "低"
      acc[key] = (acc[key] || 0) + 1
      return acc
    },
    {} as Record<string, number>,
  )

  return {}
}

async function main() {
  const checkpointer = new MemorySaver()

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
    .compile({ checkpointer })

  const threadId = "chat-session-001"

  // 初期状態
  let state = {
    messageCount: 0,
    totalTokens: 0,
    lastSummaryAt: 0,
  }

  // 15回の会話をシミュレート（メモリ節約のため）
  for (let i = 0; i < 15; i++) {
    if (i === 10) {
    } else if (i === 20) {
    } else if (i === 30) {
    }

    state = await graph.invoke(state, { configurable: { thread_id: threadId } })

    // 5回ごとに区切り
    if ((i + 1) % 5 === 0 && i < 14) {
    }
  }
  const _newSession = await graph.invoke(
    { messageCount: 0, totalTokens: 0, lastSummaryAt: 0 },
    { configurable: { thread_id: "chat-session-002" } },
  )
  const _originalCheck = await graph.invoke(
    {},
    { configurable: { thread_id: threadId } },
  )
}

main().catch(console.error)
