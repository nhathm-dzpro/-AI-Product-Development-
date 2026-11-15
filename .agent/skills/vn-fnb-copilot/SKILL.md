---
name: vn-fnb-copilot
description: "Governed Vietnamese Restaurant Copilot — tool-grounded AI analytics for sales, low-stock warnings, and dish profit margins without hallucinations. Usage: /vn-fnb-copilot <query-or-tool>"
argument-hint: <query-or-tool>
---

# /vn-fnb-copilot

Architect, evaluate, and tune the Governed AI Restaurant Copilot for `$ARGUMENTS`.

## Usage

```bash
/vn-fnb-copilot <query-or-tool>
```

`$ARGUMENTS` is a sample user question (e.g. `"Doanh thu tuần này thế nào?"`, `"Nguyên liệu nào sắp hết?"`), a backend tool (`sales`, `inventory`, `profit`, `product`), or a prompt tuning task. If empty, inspect the current AI Copilot architecture.

## Phase 1 — Governed AI Rules (Zero Financial Hallucination)

The AI Restaurant Copilot is an operational and financial advisor for Vietnamese restaurant managers and owners. It MUST be grounded in verified database calculations.

1. **Strict Tool-Bound Execution:**
   - The LLM **never** connects directly to PostgreSQL and never generates raw SQL.
   - The LLM is given 4 deterministic backend tools:
     - `get_sales_report({ days })`: Aggregates total revenue, order count, and average order value.
     - `get_low_stock_items()`: Queries ingredients where `stockQuantity <= minimumStock`.
     - `get_product_performance()`: Computes sales volume, revenue, and slow-moving dishes.
     - `get_profit_metrics()`: Calculates Gross Revenue, estimated recipe COGS (giá vốn), and Net Profit.
   - The model chooses a tool, the backend executes the Prisma query, and the LLM formats the response.

2. **Vietnamese F&B Terminology & Tone:**
   - Responses must use natural, professional Vietnamese F&B industry language:
     - **COGS** ➔ Giá vốn hàng bán / Giá nguyên liệu
     - **Stockout / Out of stock** ➔ Hết hàng / Cháy hàng
     - **Low stock** ➔ Sắp hết nguyên liệu / Chạm ngưỡng tối thiểu
     - **Top sellers** ➔ Món bán chạy nhất / Best-seller
     - **Slow-moving items** ➔ Món bán chậm / Tồn đọng
     - **Net profit** ➔ Lợi nhuận ròng / Lợi nhuận thực tế
     - **Format currency** ➔ `formatCompactCurrency` (e.g., `12.5M VNĐ`, `55.000 đ`)
   - Tone: Respectful, analytical, actionable (always include a concrete recommendation, e.g. "💡 *Gợi ý: Nhập thêm 10kg thịt bò trước ca tối...*").

3. **Fallback & API Key Graceful Degradation:**
   - If `AI_API_KEY` is missing or the external provider fails, the backend must execute the deterministic tool directly and return formatted structured data rather than throwing a 500 error.

## Phase 2 — Implementation & Evaluation Checklist

Every AI Copilot flow must satisfy the following checklist:

- [ ] `backend/src/ai/prompts/restaurant.prompt.ts`: Specialized system prompt embedding role, tone, and currency formatting rules.
- [ ] `backend/src/ai/tools/sales.tool.ts`: Aggregates real `prisma.order` records.
- [ ] `backend/src/ai/tools/inventory.tool.ts`: Queries real `prisma.ingredient` threshold breaches.
- [ ] `backend/src/ai/tools/profit.tool.ts`: Deducts recipe BOM costs from completed order revenues.
- [ ] `backend/src/ai/tools/product.tool.ts`: Groups completed order items to rank performance.
- [ ] `backend/src/ai/ai.service.ts`: Tool-calling orchestration loop using the official `@google/genai` SDK.
- [ ] `mobile/app/ai-copilot.tsx`: Connects to `POST /api/ai/ask` with typing indicator, markdown formatting, and suggested query chips.

## Phase 3 — Truthfulness & Safety Gates (Hard Refusal)

**Refuse to deploy the AI Copilot if any of the following gates fail:**
1. **No Ungrounded Numbers:** Every currency figure and quantity stated by the AI MUST trace back to a field returned by one of the 4 backend tools.
2. **No Autonomous Mutations:** The AI Copilot is strictly read-only. It CANNOT create orders, modify prices, or delete records.
3. **RBAC Isolation:** Floor staff (`STAFF`) cannot query financial net profit metrics via the AI Copilot.

## Repo Assets (verified paths)

- System Prompt: `backend/src/ai/prompts/restaurant.prompt.ts`
- Tool Definitions: `backend/src/ai/tools/`
- Copilot Service: `backend/src/ai/ai.service.ts`
- Mobile Chat Screen: `mobile/app/ai-copilot.tsx`
- PRD AI Specification: `docs/PRODUCT_REQUIREMENTS.md` (§8.5)

## Related

- `/prisma-inventory-tx` — inventory data source for stock tools
- `/rbac-security-guard` — protect copilot endpoints from unauthorized staff
