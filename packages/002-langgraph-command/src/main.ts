import { Annotation, Command, StateGraph } from "@langchain/langgraph"

// 状態の定義
const StateAnnotation = Annotation.Root({
  foo: Annotation<string>,
  bar: Annotation<string>,
  score: Annotation<number>,
  result: Annotation<string>,
  processed: Annotation<boolean>,
  retryCount: Annotation<number>,
})

// 基本的なCommandの使用例
const myNode = (_state: typeof StateAnnotation.State) => {
  return new Command({
    // 状態の更新
    update: {
      foo: "updated by myNode",
      processed: true,
    },
    // 次のノードへの遷移
    goto: "myOtherNode",
  })
}

// 別のノード
const myOtherNode = (_state: typeof StateAnnotation.State) => {
  return {
    bar: "updated by myOtherNode",
  }
}

// 条件に応じた動的ルーティングの例
const routerNode = (state: typeof StateAnnotation.State) => {
  if (state.score > 80) {
    return new Command({
      update: {
        result: "優秀",
        processed: true,
      },
      goto: "celebrateNode",
    })
  }
  if (state.score > 60) {
    return new Command({
      update: {
        result: "合格",
        processed: true,
      },
      goto: "passNode",
    })
  }
  return new Command({
    update: {
      result: "要改善",
      processed: true,
    },
    goto: "retryNode",
  })
}

// 各結果ノード
const celebrateNode = (_state: typeof StateAnnotation.State) => {
  return { bar: "celebration complete" }
}

const passNode = (_state: typeof StateAnnotation.State) => {
  return { bar: "pass complete" }
}

const retryNode = (_state: typeof StateAnnotation.State) => {
  return { bar: "retry suggested" }
}

// 再帰実行の例（自分自身へgoto）
const retryableNode = (state: typeof StateAnnotation.State) => {
  if (state.retryCount < 3) {
    return new Command({
      update: {
        retryCount: state.retryCount + 1,
      },
      goto: "retryable", // 自分自身へ遷移することで再実行
    })
  }

  return {
    result: "最大試行回数に達しました",
    processed: true,
  }
}

// グラフの構築
const buildBasicGraph = () => {
  const graph = new StateGraph(StateAnnotation)
    .addNode("myNode", myNode, {
      ends: ["myOtherNode"], // Commandで遷移する可能性のあるノードを指定
    })
    .addNode("myOtherNode", myOtherNode)
    .addEdge("__start__", "myNode")

  return graph.compile()
}

const buildRouterGraph = () => {
  const graph = new StateGraph(StateAnnotation)
    .addNode("router", routerNode, {
      ends: ["celebrateNode", "passNode", "retryNode"], // 3つの遷移先を指定
    })
    .addNode("celebrateNode", celebrateNode)
    .addNode("passNode", passNode)
    .addNode("retryNode", retryNode)
    .addEdge("__start__", "router")

  return graph.compile()
}

const buildRetryGraph = () => {
  const graph = new StateGraph(StateAnnotation)
    .addNode("retryable", retryableNode, {
      ends: ["retryable"], // 自分自身へ遷移する可能性があることを指定
    })
    .addEdge("__start__", "retryable")

  return graph.compile()
}

// 実行例
async function main() {
  const basicGraph = buildBasicGraph()
  const _basicResult = await basicGraph.invoke({
    foo: "initial",
    bar: "initial",
    score: 0,
    result: "",
    processed: false,
  })
  const routerGraph = buildRouterGraph()
  const _highScoreResult = await routerGraph.invoke({
    foo: "",
    bar: "",
    score: 90,
    result: "",
    processed: false,
  })
  const _lowScoreResult = await routerGraph.invoke({
    foo: "",
    bar: "",
    score: 50,
    result: "",
    processed: false,
  })
  const retryGraph = buildRetryGraph()
  const _retryResult = await retryGraph.invoke({
    foo: "",
    bar: "",
    score: 0,
    result: "",
    processed: false,
    retryCount: 0,
  })
}

// 実行
main().catch(console.error)
