課程費用計算 Agent

## 成果摘要

我完成了一個以 Python 撰寫的命令列 Agent。使用者用自然語言提出用品費用問題，模型可選擇呼叫本地的 calculate_order_total 工具。Python 驗證整份訂單並精確加總，再把結果交回模型整理成回答。

這個程式展示了 Agent 的核心分工：

- **模型**：理解使用者語句、決定是否需要工具、整理回答。
- **應用程式**：保管工具清單、執行模型提出的呼叫、回傳工具結果。
- **工具**：驗證訂單並處理必須精確且可驗證的計算。

## 架構

~~~mermaid
sequenceDiagram
    actor U as 使用者
    participant P as Python Agent
    participant M as Responses API 模型
    participant T as 計算工具
    U->>P: 用品費用問題
    P->>M: 問題 + 工具定義
    M-->>P: function_call 與 JSON 參數
    P->>T: 驗證品項並計算
    T-->>P: 計算結果或錯誤
    P->>M: function_call_output
    M-->>P: 自然語言回答
    P-->>U: 最終答案
~~~

## 設計與實作

工具使用嚴格的 JSON Schema，要求模型提供品項清單與折扣。每一個品項必須包含名稱、單價與整數數量。程式再次檢查欄位和資料型別，因此不會只依靠模型遵守規則。

計算使用 Python Decimal，避免一般二進位浮點數在金額計算中產生的精度問題。空訂單、負數金額、負數數量、非有限數值與格式不符的品項都會被拒絕。

ask_agent 會反覆呼叫 Responses API：

1. 把使用者問題和工具定義送給模型。
2. 將模型回覆項目保存在對話輸入中。
3. 找出回覆中的 function_call。
4. 由 Python 執行已註冊的函式。
5. 以相同 call_id 將工具結果交回模型。
6. 模型輸出最終答案後停止。

程式限制最多四輪工具呼叫，避免錯誤狀態造成無限循環。未知函式不會被執行。

## 示意執行追蹤

以下為設計示例，說明預期資料流；它不是實際 API 執行日誌。

使用者輸入：

> 7 本筆記本每本 35 元，5 支筆每支 12 元，折 50 元，總共多少？

模型工具呼叫示意：

~~~json
{
  "name": "calculate_order_total",
  "arguments": {
    "items": [
      {"name": "筆記本", "unit_price": 35, "quantity": 7},
      {"name": "筆", "unit_price": 12, "quantity": 5}
    ],
    "discount": 50
  }
}
~~~

本地工具回傳示意：

~~~json
{
  "ok": true,
  "currency": "TWD",
  "lines": [
    {"name": "筆記本", "unit_price": 35.0, "quantity": 7, "line_total": 245.0},
    {"name": "筆", "unit_price": 12.0, "quantity": 5, "line_total": 60.0}
  ],
  "subtotal": 305.0,
  "discount": 50.0,
  "total": 255.0
}
~~~

預期回答：

> 兩項用品合計 305 元，折扣 50 元，應付 255 元。

## 學習反思

一開始我把 Agent 想成「接上 API 的聊天機器人」。實作之後，我發現 API 只提供模型回覆；應用程式仍必須接住工具呼叫、驗證參數、執行本地程式，並把結果交回模型。真正讓系統形成行動循環的是這段控制流程。

我也學到模型不應負責所有工作。語言理解和說明適合交給模型；金額運算和輸入驗證應交給普通程式。工具呼叫不是模型自行執行 Python，而是模型提出結構化請求，由應用程式決定是否及如何執行。

## 執行狀態

此份交付未提供 API key，因此沒有對線上模型進行呼叫，也沒有把示意對話標為真實輸出。程式已按官方 Responses API function calling 流程撰寫；實際執行需設定 OPENAI_API_KEY。

## 官方參考

- [OpenAI Docs：Function calling](https://developers.openai.com/api/docs/guides/function-calling)
- [OpenAI Python API reference](https://developers.openai.com/api/reference/python)
