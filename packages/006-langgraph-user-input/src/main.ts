import { stdin as input, stdout as output } from "node:process"
import * as readline from "node:readline/promises"
import { Annotation, MemorySaver, StateGraph } from "@langchain/langgraph"

// グラフの状態定義
const GraphState = Annotation.Root({
  // 現在のステップ
  currentStep: Annotation<string>,
  // 収集した情報
  userName: Annotation<string>,
  userHobby: Annotation<string>,
  userChoice: Annotation<string>,
  // 処理履歴
  steps: Annotation<string[]>({
    reducer: (prev, next) => [...prev, ...next],
    default: () => [],
  }),
})

// ステップ1: 初期処理と名前の質問
async function askNameNode(_state: typeof GraphState.State) {
  return {
    currentStep: "waiting_name",
    steps: ["名前を質問"],
  }
}

// ステップ2: 名前を処理して趣味を質問
async function askHobbyNode(state: typeof GraphState.State) {
  if (!state.userName) {
    // 名前がまだ入力されていない場合はスキップ
    return state
  }

  return {
    currentStep: "waiting_hobby",
    steps: [`${state.userName}さんに挨拶`, "趣味を質問"],
  }
}

// ステップ3: 趣味を処理して選択肢を質問
async function askChoiceNode(state: typeof GraphState.State) {
  if (!state.userHobby) {
    // 趣味がまだ入力されていない場合はスキップ
    return state
  }

  return {
    currentStep: "waiting_choice",
    steps: [`趣味「${state.userHobby}」を確認`, "飲み物を質問"],
  }
}

// ステップ4: 最終処理
async function finalNode(state: typeof GraphState.State) {
  if (!state.userChoice) {
    // 選択がまだ入力されていない場合はスキップ
    return state
  }

  const drink = state.userChoice === "1" ? "コーヒー" : "お茶"

  const _summary = `
=== 収集した情報のまとめ ===
名前: ${state.userName}
趣味: ${state.userHobby}
好きな飲み物: ${drink}
処理ステップ: ${[...state.steps, "完了"].join(" → ")}
`

  return {
    currentStep: "completed",
    steps: ["まとめを表示"],
  }
}

// 条件分岐：次のノードを決定
function routeByStep(state: typeof GraphState.State) {
  switch (state.currentStep) {
    case "waiting_name":
      return state.userName ? "askHobby" : "__end__"
    case "waiting_hobby":
      return state.userHobby ? "askChoice" : "__end__"
    case "waiting_choice":
      return state.userChoice ? "final" : "__end__"
    case "completed":
      return "__end__"
    default:
      return "__end__"
  }
}

// グラフの構築
async function createGraph() {
  const workflow = new StateGraph(GraphState)
    .addNode("askName", askNameNode)
    .addNode("askHobby", askHobbyNode)
    .addNode("askChoice", askChoiceNode)
    .addNode("final", finalNode)
    .addEdge("__start__", "askName")
    .addConditionalEdges("askName", routeByStep)
    .addConditionalEdges("askHobby", routeByStep)
    .addConditionalEdges("askChoice", routeByStep)
    .addEdge("final", "__end__")

  const memory = new MemorySaver()
  return workflow.compile({ checkpointer: memory })
}

// メイン実行関数
async function main() {
  const app = await createGraph()
  const threadId = "demo-thread"
  const config = { configurable: { thread_id: threadId } }

  // readlineインターフェースの作成
  const rl = readline.createInterface({ input, output })

  try {
    // 初回実行（askNameノードを実行）
    let state = await app.invoke({}, config)

    // 名前の入力
    if (state.currentStep === "waiting_name") {
      const name = await rl.question("入力: ")
      state = await app.invoke({ userName: name }, config)
    }

    // 趣味の入力
    if (state.currentStep === "waiting_hobby") {
      const hobby = await rl.question("入力: ")
      state = await app.invoke({ userHobby: hobby }, config)
    }

    // 選択の入力
    if (state.currentStep === "waiting_choice") {
      let choice = ""
      while (choice !== "1" && choice !== "2") {
        choice = await rl.question("入力: ")
        if (choice !== "1" && choice !== "2") {
        }
      }
      state = await app.invoke({ userChoice: choice }, config)
    }
  } finally {
    rl.close()
  }
}

// 別の実装例: ブレークポイントを使用したパターン
async function breakpointExample() {
  const SimpleState = Annotation.Root({
    messages: Annotation<string[]>({
      reducer: (prev, next) => [...prev, ...next],
      default: () => [],
    }),
    userInput: Annotation<string>,
  })

  // 質問ノード
  async function questionNode(_state: typeof SimpleState.State) {
    return {
      messages: ["何かお手伝いできることはありますか？"],
    }
  }

  // 応答処理ノード
  async function responseNode(state: typeof SimpleState.State) {
    const input = state.userInput || "（無回答）"

    if (input.toLowerCase().includes("help")) {
      return {
        messages: [`「${input}」→ ヘルプが必要ですね。サポートします！`],
      }
    }

    return {
      messages: [`「${input}」について承知しました。`],
    }
  }

  const workflow = new StateGraph(SimpleState)
    .addNode("question", questionNode)
    .addNode("response", responseNode)
    .addEdge("__start__", "question")
    .addEdge("question", "response")
    .addEdge("response", "__end__")

  // ブレークポイントを設定（questionノードの後で停止）
  const memory = new MemorySaver()
  const app = workflow.compile({
    checkpointer: memory,
    interruptBefore: ["response"], // responseノードの前で中断
  })

  const rl = readline.createInterface({ input, output })

  try {
    const config = { configurable: { thread_id: "breakpoint-demo" } }

    // 実行（questionノードまで実行されて中断）
    const _state1 = await app.invoke({}, config)

    // 現在の状態を確認
    const _checkpoint = await app.getState(config)

    // ユーザー入力を取得
    const userInput = await rl.question("\n入力: ")

    // 入力を渡して実行を再開
    const _state2 = await app.invoke({ userInput }, config)
  } finally {
    rl.close()
  }
}

// エラーハンドリング付きで実行
async function run() {
  try {
    // メインデモを実行
    await main()

    // ブレークポイントの例も実行
    await breakpointExample()
  } catch (error) {
    console.error("エラーが発生しました:", error)
  }
}

run()
