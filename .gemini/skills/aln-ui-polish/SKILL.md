---
name: aln-ui-polish
description: "ALNrestaurant UI/UX Design Standard — modern minimalist Fintech/POS design system (GrabMerchant / KiotViet / MoMo aesthetic), Terracotta & warm cream palette, fixed 18/16/15/13/12 Typography Scale, 3-column searchable logo grid pickers, and cross-platform Expo/Web stability rules. Usage: /aln-ui-polish <screen-or-component>"
argument-hint: <screen-or-component>
---

# /aln-ui-polish

Design, refine, and audit UI/UX components for `$ARGUMENTS` following the official **ALNrestaurant** minimalist Fintech / F&B POS visual and interaction standards.

## Usage

```bash
/aln-ui-polish <screen-or-component>
```

`$ARGUMENTS` is the target screen or component (e.g., `BankAccountsModal`, `PaymentCheckoutModal`, `inventory.tsx`, `menu.tsx`).

---

## 1. Visual Identity & Color System

Adopt a minimalist, refined Fintech / F&B POS aesthetic inspired by **GrabMerchant**, **KiotViet**, and **MoMo**:

| Role | Token / Hex | Usage |
| :--- | :--- | :--- |
| **Brand Primary** | `#E85D2A` | Primary CTA buttons, active focus borders, active picker tiles, default text pills |
| **Brand Dark** | `#C9491B` | Pressed/emphasis text on tinted surfaces |
| **Brand Soft Tint** | `#FFF8F5` / `#FFF1EB` | Selected grid tiles, soft pill fills, subtle icon containers |
| **Canvas Warm** | `#FFF8F5` / `#F8FAFC` | Screen & modal sheet backgrounds |
| **Surface Card** | `#FFFFFF` | Clean elevated content cards, form surfaces, list rows |
| **Hairline Border** | `#E2E8F0` | Crisp 1px card, input & grid tile borders |
| **Text Primary** | `#0F172A` | Modal/section titles, entered values, primary card headings |
| **Text Label** | `#334155` | Form field labels, switch titles, secondary data labels |
| **Text Muted** | `#64748B` | Subtitles, helper descriptions, metadata captions |
| **Text Placeholder** | `#94A3B8` | Input placeholders & muted icons |
| **Semantic Status** | Success `#15803D` (`#DCFCE7`) · Warning `#B45309` (`#FEF3C7`) · Danger `#DC2626` (`#FEE2E2`) | Inline status feedback & destructive actions |

- **No visual gimmicks:** Avoid simulated dark credit-card mockups and avoid decorative star icons (`★`) on default badges/buttons — use crisp, text-only pills (`Mặc định`, `Đặt mặc định`).
- **Neutral placeholders only:** NEVER use real personal names in code, mockups, or input placeholders. Always use neutral generic placeholders (e.g., `VD: NGUYEN VAN A`, `example@gmail.com`, `0905 123 456`).
- Cards use `#FFFFFF` fill, `1px` `#E2E8F0` border, and light elevation (`elevation: 2`).

---

## 2. Form Ergonomics & 3-Column Logo Grid Picker

1. **No Cluttered Multi-Row Chip Walls:**
   - Never arrange more than **4 chips/pills** horizontally.
   - For brand/bank lists or ≥ 5 options, use a **Searchable Picker** with a **3-column Grid** displaying official brand logos (`resizeMode="contain"`, with automatic brand-colored abbreviation fallback on offline/error) centered above clean labels.
   - Selected grid tile uses `#E85D2A` border (`1.5px`) and `#FFF8F5` background tint.
2. **Unified Logo Container (`48×48`):**
   - Wrap every bank and e-wallet logo (including MoMo `#D82D8B` as a `34×34` inner rounded badge) inside an identical `48×48` white container (`borderRadius: 12`, `borderWidth: 1`, `borderColor: '#E2E8F0'`, `padding: 6`) so all logos maintain identical visual proportions across saved lists, selectors, and picker grids.
3. **Zero Unnecessary Technical Inputs:**
   - Do not expose raw technical fields (manual VietQR/BIN bank codes) in everyday POS flows when a curated bank/e-wallet catalog already covers supported providers.
4. **Smart Minimalist Inputs:**
   - Auto-clean extraneous whitespace on account/ID inputs and auto-format uppercase ASCII on banking holder names where required by VietQR.
   - Use crisp focus states (`borderColor: '#E85D2A'`) and a solid full-width primary CTA button.

---

## 3. Fixed Typography Scale (`18 / 16 / 15 / 13 / 12`), Radii & Spacing

Every screen and modal MUST follow the exact 5-step Typography Scale below. Elements sharing the same UI role MUST use identical `fontSize`, `fontWeight`, and `color` — never pick ad-hoc sizes (like `12.5`, `13.5`, `15.5`, or `17`):

| Role Token | Size | Weight | Color | Usage |
| :--- | :---: | :---: | :---: | :--- |
| `modalTitle` | `18` | `'700'` | `#0F172A` | Main modal / header titles (e.g. *"Tài khoản nhận tiền QR"*, *"Chọn ngân hàng / ví nhận tiền"*) |
| `sectionTitle` | `16` | `'700'` | `#0F172A` | Section headings (e.g. *"Tài khoản đã lưu"*, *"Thêm tài khoản mới"*) — never mix different sizes across sibling sections |
| `primaryValue` | `15` | `'700'` | `#0F172A` | Bank names, account numbers, selector values, filled input text |
| `primaryPlaceholder` | `15` | `'500'` | `#94A3B8` | Empty input / placeholder text (same `15px` size as `primaryValue` so typing never causes a font-size jump) |
| `fieldLabel` | `13` | `'600'` | `#334155` | Form field labels, toggle/switch titles (*"Ngân hàng / Ví nhận tiền"*, *"Số tài khoản"*, *"Đặt làm tài khoản mặc định"*) |
| `subText` | `12` | `'400'` | `#64748B` | Subtitles, descriptions, *"Mã VietQR: ..."*, switch helper notes, empty-state text |
| `primaryButton` | `15` | `'700'` | `#FFFFFF` | Full-width primary CTA button labels (*"Lưu tài khoản"*) |
| `actionPill` | `12` | `'600'` | semantic | Small action buttons, badges, pills, inline confirmations, grid item labels (*"Mặc định"*, *"Đặt mặc định"*, *"Xóa"*) |

### Reusable `TYPOGRAPHY` Constants

```ts
export const TYPOGRAPHY = {
  modalTitle: { fontSize: 18, fontWeight: '700' as const, color: '#0F172A' },
  sectionTitle: { fontSize: 16, fontWeight: '700' as const, color: '#0F172A' },
  primaryValue: { fontSize: 15, fontWeight: '700' as const, color: '#0F172A' },
  primaryPlaceholder: { fontSize: 15, fontWeight: '500' as const, color: '#94A3B8' },
  fieldLabel: { fontSize: 13, fontWeight: '600' as const, color: '#334155' },
  subText: { fontSize: 12, fontWeight: '400' as const, color: '#64748B' },
  primaryButton: { fontSize: 15, fontWeight: '700' as const, color: '#FFFFFF' },
  actionPill: { fontSize: 12, fontWeight: '600' as const },
};
```

- **Input No-Jump Rule:** Always set `fontSize: TYPOGRAPHY.primaryValue.fontSize` (`15`) on `TextInput` and toggle only `fontWeight` between `'500'` (empty/placeholder) and `'700'` (filled), with `placeholderTextColor="#94A3B8"`.
- **Unified Radii:**
  - Inputs, Grid Tiles & Buttons: `borderRadius: 14`
  - Cards & Modals: `borderRadius: 16`–`18` (cards) and `borderRadius: 20` (modals/sheets)
  - Status Pills: `borderRadius: 999`
- **Spacing Rhythm:**
  - Generous breathing room (`gap: 14–16`, inner card padding `16–18px`).

---

## 4. Cross-Platform Stability Rules (Expo Go + Web)

1. **Avoid Nested `<Modal>` Components:** Render pickers as inline overlays inside the active modal container so iOS never freezes or drops modals.
2. **Keyboard Safety:** Wrap modal forms in `KeyboardAvoidingView` (`behavior={Platform.OS === 'ios' ? 'padding' : 'height'}`) and set `keyboardShouldPersistTaps="handled"` on every `ScrollView`.
3. **Zero Render / Fetch Loops:** Keep parent callbacks (`onChanged`) in a `useRef` updated via `useEffect`; only notify parent on actual mutations (create/update/delete), never on initial open fetch.
4. **Prevent Layout Jumps:** Match `minHeight` between loading & empty states so forms below stay rock-steady.
5. **Web-Safe Feedback:** Always render inline feedback banners and inline destructive confirmations (never rely solely on multi-button `Alert.alert`).
