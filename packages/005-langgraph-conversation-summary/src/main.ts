import { ChatAnthropic } from "@langchain/anthropic";
import { HumanMessage, AIMessage, SystemMessage, BaseMessage, trimMessages } from "@langchain/core/messages";
import { Annotation, MessagesAnnotation, StateGraph } from "@langchain/langgraph";
import { MemorySaver } from "@langchain/langgraph";
import { v4 as uuidv4 } from "uuid";
import * as dotenv from "dotenv";
import * as path from "path";
import { fileURLToPath } from "url";

// ES Modules環境での__dirnameの代替
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// .envファイルを読み込み（パッケージディレクトリから）
dotenv.config({ path: path.resolve(__dirname, "../.env") });

// グラフの状態定義（メッセージと要約を含む）
const GraphAnnotation = Annotation.Root({
  ...MessagesAnnotation.spec,
  summary: Annotation<string>({
    reducer: (_, action) => action,
    default: () => "",
  }),
});

// モデルの初期化
const model = new ChatAnthropic({
  model: "claude-3-5-haiku-20241022",
  temperature: 0,
});

// チャットボットノード：メッセージを処理してAIの応答を返す
async function callModel(state: typeof GraphAnnotation.State) {
  const { messages, summary } = state;
  
  // 要約がある場合はシステムメッセージとして追加
  const systemMessages: BaseMessage[] = summary 
    ? [new SystemMessage(`これまでの会話の要約: ${summary}`)]
    : [];
  
  const allMessages = [...systemMessages, ...messages];
  const response = await model.invoke(allMessages);
  
  return { messages: [response] };
}

// 会話の要約を作成するノード
async function summarizeConversation(state: typeof GraphAnnotation.State) {
  const { messages } = state;
  
  // 要約を作成
  const summaryPrompt = new SystemMessage(
    "以下の会話を簡潔に要約してください。重要なポイントと文脈を保持してください。"
  );
  
  const response = await model.invoke([summaryPrompt, ...messages]);
  
  // 最新の2つのメッセージを保持し、古いメッセージを削除
  const messagesKeep = messages.slice(-2);
  
  return {
    summary: response.content as string,
    messages: messagesKeep,
  };
}

// 条件分岐：メッセージ数をチェック
function shouldContinue(state: typeof GraphAnnotation.State) {
  const { messages } = state;
  
  // メッセージが6件を超えたら要約を作成
  if (messages.length > 6) {
    return "summarize";
  }
  return "end";
}

// グラフの構築
async function createGraph() {
  const workflow = new StateGraph(GraphAnnotation)
    .addNode("conversation", callModel)
    .addNode("summarize_conversation", summarizeConversation)
    .addEdge("__start__", "conversation")
    .addConditionalEdges("conversation", shouldContinue, {
      summarize: "summarize_conversation",
      end: "__end__",
    })
    .addEdge("summarize_conversation", "__end__");

  // メモリを使用してグラフをコンパイル
  const memory = new MemorySaver();
  return workflow.compile({ checkpointer: memory });
}

// メインの実行関数
async function main() {
  console.log("=== 会話履歴の要約デモ ===\n");
  
  const app = await createGraph();
  const threadId = uuidv4();
  const config = { configurable: { thread_id: threadId } };
  
  // テスト用の会話
  const conversations = [
    "こんにちは！私は太郎です。プログラミングを学んでいます。",
    "TypeScriptとJavaScriptの違いは何ですか？",
    "なるほど、型安全性が重要なんですね。",
    "ReactとVueではどちらがおすすめですか？",
    "プロジェクトの規模によって選択すべきなんですね。",
    "バックエンドはNode.jsを使おうと思っています。",
    "データベースはPostgreSQLとMySQLで迷っています。", // ここで要約がトリガーされる
    "認証機能も実装したいです。",
  ];
  
  for (let i = 0; i < conversations.length; i++) {
    const userInput = conversations[i];
    console.log(`\n[ユーザー ${i + 1}]: ${userInput}`);
    
    // グラフを実行
    const result = await app.invoke(
      { messages: [new HumanMessage(userInput)] },
      config
    );
    
    // 現在の状態を取得
    const currentState = await app.getState(config);
    const messageCount = currentState.values.messages.length;
    const hasSummary = !!currentState.values.summary;
    
    // 最後のAI応答を表示
    const lastMessage = result.messages[result.messages.length - 1];
    console.log(`[AI]: ${lastMessage.content}`);
    
    // 状態情報を表示
    console.log(`  📊 メッセージ数: ${messageCount}`);
    if (hasSummary) {
      console.log(`  📝 要約が作成されました`);
      const summaryText = String(currentState.values.summary);
      console.log(`  要約内容: ${summaryText.substring(0, 100)}...`);
    }
  }
  
  console.log("\n=== 実行完了 ===");
}

// エラーハンドリング付きで実行
main().catch(console.error);