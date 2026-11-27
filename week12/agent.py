"""A small course-expense agent using the OpenAI Responses API."""

from __future__ import annotations

import json
import os
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

from openai import OpenAI, OpenAIError


MODEL = os.getenv("OPENAI_MODEL", "gpt-5.5")
MAX_TOOL_ROUNDS = 4

INSTRUCTIONS = """
你是一個課程費用助理。使用繁體中文回答。
凡涉及商品總價、折扣或合計，請呼叫 calculate_order_total 工具；
不要自行心算或捏造工具結果。工具回傳錯誤時，請說明原因並詢問修正資料。
若不需要計算，直接回答使用者。
"""

TOOLS = [
    {
        "type": "function",
        "name": "calculate_order_total",
        "description": "計算多項課程用品的折扣後總金額。負數單價、數量或折扣均不接受。",
        "strict": True,
        "parameters": {
            "type": "object",
            "properties": {
                "items": {
                    "type": "array",
                    "description": "訂單品項清單",
                    "items": {
                        "type": "object",
                        "properties": {
                            "name": {
                                "type": "string",
                                "description": "品項名稱",
                            },
                            "unit_price": {
                                "type": "number",
                                "description": "單件價格，使用新臺幣",
                            },
                            "quantity": {
                                "type": "integer",
                                "description": "購買數量",
                            },
                        },
                        "required": ["name", "unit_price", "quantity"],
                        "additionalProperties": False,
                    },
                },
                "discount": {
                    "type": "number",
                    "description": "折扣金額；沒有折扣時傳入 0",
                },
            },
            "required": ["items", "discount"],
            "additionalProperties": False,
        },
    }
]


def calculate_order_total(
    items: list[dict[str, object]], discount: int | float
) -> dict[str, object]:
    """Validate and total an order with decimal arithmetic."""
    if not isinstance(items, list) or not items:
        return {"ok": False, "error": "訂單至少需要一個品項。"}

    try:
        deduction = Decimal(str(discount))
    except (InvalidOperation, TypeError, ValueError):
        return {"ok": False, "error": "折扣格式無效。"}

    if not deduction.is_finite():
        return {"ok": False, "error": "折扣必須是有限數值。"}
    if deduction < 0:
        return {"ok": False, "error": "折扣不可為負數。"}

    lines: list[dict[str, object]] = []
    subtotal = Decimal("0")

    for index, item in enumerate(items, start=1):
        if not isinstance(item, dict):
            return {"ok": False, "error": f"第 {index} 項格式無效。"}

        if set(item) != {"name", "unit_price", "quantity"}:
            return {"ok": False, "error": f"第 {index} 項欄位不完整或包含未允許的欄位。"}

        name = item["name"]
        quantity = item["quantity"]
        if not isinstance(name, str) or not name.strip():
            return {"ok": False, "error": f"第 {index} 項缺少品項名稱。"}
        if isinstance(quantity, bool) or not isinstance(quantity, int):
            return {"ok": False, "error": f"第 {index} 項數量必須是整數。"}
        if quantity < 0:
            return {"ok": False, "error": f"第 {index} 項數量不可為負數。"}

        try:
            unit_price = Decimal(str(item["unit_price"]))
        except (InvalidOperation, TypeError, ValueError):
            return {"ok": False, "error": f"第 {index} 項單價格式無效。"}

        if not unit_price.is_finite():
            return {"ok": False, "error": f"第 {index} 項單價必須是有限數值。"}
        if unit_price < 0:
            return {"ok": False, "error": f"第 {index} 項單價不可為負數。"}

        line_total = unit_price * quantity
        subtotal += line_total
        lines.append(
            {
                "name": name.strip(),
                "unit_price": float(unit_price),
                "quantity": quantity,
                "line_total": float(
                    line_total.quantize(
                        Decimal("0.01"), rounding=ROUND_HALF_UP
                    )
                ),
            }
        )

    total = max(Decimal("0"), subtotal - deduction)
    subtotal = subtotal.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    total = total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    deduction = deduction.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    return {
        "ok": True,
        "currency": "TWD",
        "lines": lines,
        "subtotal": float(subtotal),
        "discount": float(deduction),
        "total": float(total),
    }


def dispatch_tool(name: str, arguments_json: str) -> dict[str, object]:
    """Only execute tools that are explicitly registered in this application."""
    if name != "calculate_order_total":
        return {"ok": False, "error": f"不支援的工具：{name}"}

    try:
        arguments = json.loads(arguments_json)
    except json.JSONDecodeError:
        return {"ok": False, "error": "工具參數不是有效的 JSON。"}

    if not isinstance(arguments, dict):
        return {"ok": False, "error": "工具參數必須是 JSON 物件。"}
    if set(arguments) != {"items", "discount"}:
        return {"ok": False, "error": "工具參數欄位不完整或包含未允許的欄位。"}

    return calculate_order_total(
        items=arguments["items"],
        discount=arguments["discount"],
    )


def ask_agent(client: OpenAI, user_text: str) -> str:
    """Run the model/tool loop until the model produces a final text answer."""
    input_items: list[object] = [
        {"role": "user", "content": user_text},
    ]

    for _ in range(MAX_TOOL_ROUNDS):
        response = client.responses.create(
            model=MODEL,
            instructions=INSTRUCTIONS,
            input=input_items,
            tools=TOOLS,
        )

        # Keep the model's response items so its tool call can be answered.
        input_items.extend(response.output)

        function_calls = [
            item for item in response.output if item.type == "function_call"
        ]
        if not function_calls:
            return response.output_text or "模型沒有提供文字回答。"

        for call in function_calls:
            result = dispatch_tool(call.name, call.arguments)
            input_items.append(
                {
                    "type": "function_call_output",
                    "call_id": call.call_id,
                    "output": json.dumps(result, ensure_ascii=False),
                }
            )

    raise RuntimeError("Agent 超過允許的工具呼叫輪數，已停止以避免無限循環。")


def main() -> None:
    if not os.getenv("OPENAI_API_KEY"):
        raise SystemExit(
            "找不到 OPENAI_API_KEY。請先設定 API key 環境變數，再重新執行。"
        )

    client = OpenAI()
    print("課程費用 Agent 已啟動。輸入 exit 或 quit 結束。")

    while True:
        try:
            user_text = input("\n你：").strip()
        except (EOFError, KeyboardInterrupt):
            print("\n結束。")
            break

        if user_text.lower() in {"exit", "quit"}:
            print("結束。")
            break
        if not user_text:
            continue

        try:
            print("Agent：" + ask_agent(client, user_text))
        except OpenAIError as error:
            print(f"API 呼叫失敗：{error}")
        except RuntimeError as error:
            print(f"Agent 已停止：{error}")


if __name__ == "__main__":
    main()
