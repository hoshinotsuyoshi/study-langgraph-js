# 006-langgraph-user-input

ユーザー入力待機の実装例。段階的にユーザーからの情報を収集するフローと、ブレークポイントを使った中断・再開パターンを学習。

## グラフ構造

### メインフロー

```mermaid
graph TD
    Start(["__start__"])
    End(["__end__"])
    
    askName[askName<br/>名前を質問]
    askHobby[askHobby<br/>趣味を質問]
    askChoice[askChoice<br/>飲み物を質問]
    final[final<br/>まとめ表示]
    
    Start --> askName
    
    askName -->|userName入力済み| askHobby
    askName -->|userName未入力| End
    
    askHobby -->|userHobby入力済み| askChoice
    askHobby -->|userHobby未入力| End
    
    askChoice -->|userChoice入力済み| final
    askChoice -->|userChoice未入力| End
    
    final --> End
    
    style Start fill:#90EE90
    style End fill:#FFB6C1
    style askName fill:#87CEEB
    style askHobby fill:#87CEEB
    style askChoice fill:#87CEEB
    style final fill:#DDA0DD
```

### ブレークポイント実装例

```mermaid
graph TD
    Start2(["__start__"])
    End2(["__end__"])
    
    question[question<br/>質問表示]
    response[response<br/>応答処理]
    
    Start2 --> question
    question -.->|⏸️ ブレークポイント| response
    response --> End2
    
    style Start2 fill:#90EE90
    style End2 fill:#FFB6C1
    style question fill:#87CEEB
    style response fill:#87CEEB
```

## 実行方法

```bash
pnpm --filter langgraph-user-input dev
```

## 特徴

- **条件分岐**: `ConditionalEdges` を使用して、状態に応じた動的ルーティング
- **ブレークポイント**: `interruptBefore` オプションで特定ノードの前で実行を一時停止
- **状態管理**: 各段階でユーザー入力を収集し、状態として保持