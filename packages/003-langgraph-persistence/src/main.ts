import { Annotation, MemorySaver, StateGraph } from "@langchain/langgraph"

// チャットの状態定義
const ChatState = Annotation.Root({
  userName: Annotation<string>,
  favoriteColor: Annotation<string>,
  messageCount: Annotation<number>,
  conversationHistory: Annotation<string[]>({
    reducer: (prev, next) => [...prev, ...next],
    default: () => [],
  }),
})

// ユーザー情報を記憶するノード
const chatNode = (state: typeof ChatState.State) => {
  const count = state.messageCount + 1

  // 初回の会話
  if (count === 1) {
    return {
      userName: "太郎",
      favoriteColor: "青",
      messageCount: count,
      conversationHistory: ["初めまして！太郎さん。好きな色は青ですね。"],
    }
  }

  // 2回目以降は前回の情報を使って返答
  return {
    messageCount: count,
    conversationHistory: [
      `こんにちは、${state.userName}さん！`,
      `前回${state.favoriteColor}が好きだと言ってましたね。`,
      `これで${count}回目の会話です。`,
    ],
  }
}

async function main() {
  // チェックポインターを作成（メモリに保存）
  const checkpointer = new MemorySaver()

  // グラフを構築（チェックポインター付き）
  const graph = new StateGraph(ChatState)
    .addNode("chat", chatNode)
    .addEdge("__start__", "chat")
    .compile({ checkpointer }) // ← ここが重要！
  const _result1 = await graph.invoke(
    { messageCount: 0 },
    { configurable: { thread_id: "user-001" } },
  )
  const _result2 = await graph.invoke(
    {}, // 空でOK、前回の状態から続く
    { configurable: { thread_id: "user-001" } },
  )
  const _result3 = await graph.invoke(
    {},
    { configurable: { thread_id: "user-001" } },
  )
  const _result4 = await graph.invoke(
    { messageCount: 0 },
    { configurable: { thread_id: "user-002" } },
  )
  const _result5 = await graph.invoke(
    {},
    { configurable: { thread_id: "user-001" } },
  )
}

main().catch(console.error)
