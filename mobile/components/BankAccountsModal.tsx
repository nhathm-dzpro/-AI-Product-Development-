import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { bankAccountService, type BankAccountItem } from '../services';

// Design System Tokens (aln-ui-polish)
const PRIMARY = '#E85D2A';
const PRIMARY_DARK = '#C9491B';
const PRIMARY_TINT = '#FFF8F5';
const PRIMARY_SOFT = '#FFF1EB';
const CANVAS_BG = '#F8FAFC';
const SURFACE = '#FFFFFF';
const BORDER = '#E2E8F0';
const TEXT_PRIMARY = '#0F172A';
const TEXT_LABEL = '#334155';
const TEXT_MUTED = '#64748B';
const TEXT_PLACEHOLDER = '#94A3B8';

// Strict Typography Scale (18 / 16 / 15 / 13 / 12) — aln-ui-polish
const TYPOGRAPHY = {
  modalTitle: { fontSize: 18, fontWeight: '700' as const, color: TEXT_PRIMARY },
  sectionTitle: { fontSize: 16, fontWeight: '700' as const, color: TEXT_PRIMARY },
  primaryValue: { fontSize: 15, fontWeight: '700' as const, color: TEXT_PRIMARY },
  primaryPlaceholder: { fontSize: 15, fontWeight: '500' as const, color: TEXT_PLACEHOLDER },
  fieldLabel: { fontSize: 13, fontWeight: '600' as const, color: TEXT_LABEL },
  subText: { fontSize: 12, fontWeight: '400' as const, color: TEXT_MUTED },
  primaryButton: { fontSize: 15, fontWeight: '700' as const, color: '#FFFFFF' },
  actionPill: { fontSize: 12, fontWeight: '600' as const },
};

interface BankOption {
  key: string;
  bankId: string;
  bankName: string;
  shortCode: string;
  color: string;
  logoUrl: string | null;
  keywords: string;
}

// Verified official VietQR PNG logos (HTTP 200 image/png — works on both Web & Expo Go)
// plus crisp native brand badge for Ví MoMo (#D82D8B)
const VIETNAM_BANKS: BankOption[] = [
  {
    key: 'MOMO',
    bankId: '970454',
    bankName: 'Ví MoMo',
    shortCode: 'momo',
    color: '#D82D8B',
    logoUrl: null,
    keywords: 'momo vi momo 970454 vietqr',
  },
  {
    key: 'MB',
    bankId: 'MB',
    bankName: 'MB Bank',
    shortCode: 'MB',
    color: '#1D4ED8',
    logoUrl: 'https://cdn.vietqr.io/img/MB.png',
    keywords: 'mb mbbank quan doi 970422',
  },
  {
    key: 'VCB',
    bankId: 'VCB',
    bankName: 'Vietcombank',
    shortCode: 'VCB',
    color: '#15803D',
    logoUrl: 'https://cdn.vietqr.io/img/VCB.png',
    keywords: 'vcb vietcombank ngoai thuong 970436',
  },
  {
    key: 'TCB',
    bankId: 'TCB',
    bankName: 'Techcombank',
    shortCode: 'TCB',
    color: '#DC2626',
    logoUrl: 'https://cdn.vietqr.io/img/TCB.png',
    keywords: 'tcb techcombank ky thuong 970407',
  },
  {
    key: 'BIDV',
    bankId: 'BIDV',
    bankName: 'BIDV',
    shortCode: 'BIDV',
    color: '#0369A1',
    logoUrl: 'https://cdn.vietqr.io/img/BIDV.png',
    keywords: 'bidv dau tu phat trien 970418',
  },
  {
    key: 'ACB',
    bankId: 'ACB',
    bankName: 'ACB',
    shortCode: 'ACB',
    color: '#2563EB',
    logoUrl: 'https://cdn.vietqr.io/img/ACB.png',
    keywords: 'acb a chau 970416',
  },
  {
    key: 'TPB',
    bankId: 'TPB',
    bankName: 'TPBank',
    shortCode: 'TPB',
    color: '#7C3AED',
    logoUrl: 'https://cdn.vietqr.io/img/TPB.png',
    keywords: 'tpb tpbank tien phong 970423',
  },
  {
    key: 'ICB',
    bankId: 'ICB',
    bankName: 'VietinBank',
    shortCode: 'ICB',
    color: '#0284C7',
    logoUrl: 'https://cdn.vietqr.io/img/ICB.png',
    keywords: 'icb vietinbank cong thuong 970415',
  },
  {
    key: 'VPB',
    bankId: 'VPB',
    bankName: 'VPBank',
    shortCode: 'VPB',
    color: '#059669',
    logoUrl: 'https://cdn.vietqr.io/img/VPB.png',
    keywords: 'vpb vpbank viet nam thinh vuong 970432',
  },
  {
    key: 'STB',
    bankId: 'STB',
    bankName: 'Sacombank',
    shortCode: 'STB',
    color: '#0EA5E9',
    logoUrl: 'https://cdn.vietqr.io/img/SACOMBANK.png',
    keywords: 'stb sacombank sai gon thuong tin 970403',
  },
  {
    key: 'VBA',
    bankId: 'VBA',
    bankName: 'Agribank',
    shortCode: 'AGR',
    color: '#B91C1C',
    logoUrl: 'https://cdn.vietqr.io/img/VBA.png',
    keywords: 'vba agribank nong nghiep 970405',
  },
  {
    key: 'HDB',
    bankId: 'HDB',
    bankName: 'HDBank',
    shortCode: 'HDB',
    color: '#EA580C',
    logoUrl: 'https://cdn.vietqr.io/img/HDB.png',
    keywords: 'hdb hdbank phat trien tphcm 970437',
  },
  {
    key: 'VIB',
    bankId: 'VIB',
    bankName: 'VIB',
    shortCode: 'VIB',
    color: '#1D4ED8',
    logoUrl: 'https://cdn.vietqr.io/img/VIB.png',
    keywords: 'vib quoc te 970441',
  },
  {
    key: 'SHB',
    bankId: 'SHB',
    bankName: 'SHB',
    shortCode: 'SHB',
    color: '#D97706',
    logoUrl: 'https://cdn.vietqr.io/img/SHB.png',
    keywords: 'shb sai gon ha noi 970443',
  },
  {
    key: 'OCB',
    bankId: 'OCB',
    bankName: 'OCB',
    shortCode: 'OCB',
    color: '#16A34A',
    logoUrl: 'https://cdn.vietqr.io/img/OCB.png',
    keywords: 'ocb phuong dong 970448',
  },
  {
    key: 'MSB',
    bankId: 'MSB',
    bankName: 'MSB',
    shortCode: 'MSB',
    color: '#C2410C',
    logoUrl: 'https://cdn.vietqr.io/img/MSB.png',
    keywords: 'msb hang hai maritime 970426',
  },
];

function findBankMeta(bankId: string): BankOption {
  const upper = bankId.trim().toUpperCase();
  return (
    VIETNAM_BANKS.find((b) => b.bankId === upper || b.key === upper) ?? {
      key: upper || 'BANK',
      bankId: upper,
      bankName: upper || 'VietQR',
      shortCode: (upper || 'QR').slice(0, 4),
      color: PRIMARY,
      logoUrl: null,
      keywords: '',
    }
  );
}

function formatAccountNoGroups(raw: string): string {
  const clean = raw.replace(/\s+/g, '');
  if (!clean) return '';
  return clean.replace(/(.{4})(?=.)/g, '$1 ');
}

/**
 * Normalizes holder name to uppercase ASCII without Vietnamese diacritics while typing.
 */
function normalizeHolderInput(raw: string): string {
  return raw
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

function chunkIntoRows<T>(list: T[], size: number): (T | null)[][] {
  const rows: (T | null)[][] = [];
  for (let i = 0; i < list.length; i += size) {
    const slice: (T | null)[] = list.slice(i, i + size);
    while (slice.length < size) slice.push(null);
    rows.push(slice);
  }
  return rows;
}

/**
 * Bank & Wallet Logo Renderer:
 * - variant="boxed" (default): Unified 48x48 white rounded square with hairline border & 6px padding
 *   for Saved Accounts list and Form Selector so all items align identically.
 * - variant="grid": Borderless, spacious logo stage inside the 3-column picker grid so wide bank
 *   wordmarks and the MoMo icon render large, crisp, and unconstrained.
 */
function BankLogo({
  bank,
  failed,
  onError,
  variant = 'boxed',
}: {
  bank: BankOption;
  failed: boolean;
  onError: () => void;
  variant?: 'boxed' | 'grid';
}) {
  const isMoMo = bank.key === 'MOMO' || bank.bankId === '970454';
  const showImage = Boolean(bank.logoUrl) && !failed;

  if (variant === 'grid') {
    return (
      <View style={styles.gridLogoStage}>
        {isMoMo ? (
          <View style={styles.momoGridIcon}>
            <Text style={styles.momoGridText}>mo</Text>
            <Text style={[styles.momoGridText, styles.momoGridSecondLine]}>mo</Text>
          </View>
        ) : showImage ? (
          <Image
            source={{ uri: bank.logoUrl! }}
            style={styles.gridLogoImg}
            resizeMode="contain"
            onError={onError}
          />
        ) : (
          <View style={[styles.fallbackGridIcon, { backgroundColor: bank.color }]}>
            <Text style={styles.fallbackGridText}>{bank.shortCode}</Text>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.logoBox}>
      {isMoMo ? (
        <View style={styles.momoInnerIcon}>
          <Text style={styles.momoInnerText}>mo</Text>
          <Text style={[styles.momoInnerText, styles.momoInnerSecondLine]}>mo</Text>
        </View>
      ) : showImage ? (
        <Image
          source={{ uri: bank.logoUrl! }}
          style={styles.logoImg}
          resizeMode="contain"
          onError={onError}
        />
      ) : (
        <View style={[styles.fallbackInnerIcon, { backgroundColor: bank.color }]}>
          <Text style={styles.fallbackInnerText}>{bank.shortCode}</Text>
        </View>
      )}
    </View>
  );
}

interface BankAccountsModalProps {
  visible: boolean;
  onClose: () => void;
  onChanged?: (accounts: BankAccountItem[]) => void;
}

export function BankAccountsModal({ visible, onClose, onChanged }: BankAccountsModalProps) {
  const [accounts, setAccounts] = useState<BankAccountItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});

  // Minimalist Add Account Form states
  const [selectedBankKey, setSelectedBankKey] = useState<string>('MB');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [accountName, setAccountName] = useState('');
  const [setAsDefault, setSetAsDefault] = useState(true);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Stabilize parent callback via ref to prevent infinite fetch/render loops
  const onChangedRef = useRef(onChanged);
  useEffect(() => {
    onChangedRef.current = onChanged;
  }, [onChanged]);

  const loadAccounts = useCallback(async (notifyParent = false) => {
    setLoading(true);
    try {
      const data = await bankAccountService.list();
      const next = data || [];
      setAccounts(next);
      if (notifyParent) {
        onChangedRef.current?.(next);
      }
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể tải danh sách tài khoản ngân hàng',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    const run = async () => {
      if (!active) return;
      setFeedback(null);
      setConfirmDeleteId(null);
      setPickerOpen(false);
      setBankSearch('');
      await loadAccounts(false);
    };
    void run();
    return () => {
      active = false;
    };
  }, [visible, loadAccounts]);

  const markLogoFailed = useCallback((key: string) => {
    setFailedLogos((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  const selectedBank = useMemo(() => {
    return VIETNAM_BANKS.find((b) => b.key === selectedBankKey) ?? VIETNAM_BANKS[0];
  }, [selectedBankKey]);

  const filteredBankRows = useMemo(() => {
    const q = bankSearch
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const list = !q
      ? VIETNAM_BANKS
      : VIETNAM_BANKS.filter(
          (b) =>
            b.bankName.toLowerCase().includes(q) ||
            b.bankId.toLowerCase().includes(q) ||
            b.keywords.includes(q)
        );
    return chunkIntoRows(list, 3);
  }, [bankSearch]);

  const handleAccountNoChange = (val: string) => {
    // Strip extraneous whitespace automatically
    setAccountNo(val.replace(/\s+/g, ''));
  };

  const handleAccountNameChange = (val: string) => {
    // Automatically display uppercase without Vietnamese diacritics while typing
    setAccountName(normalizeHolderInput(val));
  };

  const handleAddAccount = async () => {
    const bankId = selectedBank.bankId;
    const bankName = selectedBank.bankName;
    const cleanedAccountNo = accountNo.replace(/\s+/g, '');
    const cleanedAccountName = accountName.replace(/\s+/g, ' ').trim();

    if (!cleanedAccountNo) {
      setFeedback({ type: 'error', text: 'Vui lòng nhập số tài khoản nhận tiền.' });
      return;
    }
    if (!cleanedAccountName) {
      setFeedback({ type: 'error', text: 'Vui lòng nhập tên chủ tài khoản.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const created = await bankAccountService.create({
        bankId,
        bankName,
        accountNo: cleanedAccountNo,
        accountName: cleanedAccountName,
        isDefault: setAsDefault,
      });
      setAccountNo('');
      setAccountName('');
      setFeedback({
        type: 'success',
        text: `Đã lưu tài khoản ${created.bankName} (${created.accountNo}).`,
      });
      await loadAccounts(true);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể thêm tài khoản ngân hàng',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (account: BankAccountItem) => {
    setActionId(account.id);
    setConfirmDeleteId(null);
    setFeedback(null);
    try {
      await bankAccountService.setDefault(account.id);
      setFeedback({
        type: 'success',
        text: `Đã đặt ${account.bankName} (${account.accountNo}) làm tài khoản mặc định.`,
      });
      await loadAccounts(true);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể đổi tài khoản mặc định',
      });
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (account: BankAccountItem) => {
    setActionId(account.id);
    setFeedback(null);
    try {
      await bankAccountService.remove(account.id);
      setConfirmDeleteId(null);
      setFeedback({
        type: 'success',
        text: `Đã xóa tài khoản ${account.bankName} (${account.accountNo}).`,
      });
      await loadAccounts(true);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể xóa tài khoản',
      });
    } finally {
      setActionId(null);
    }
  };

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <View style={styles.sheet}>
          {/* Modal Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Tài khoản nhận tiền QR</Text>
              <Text style={styles.subtitle}>Thiết lập ngân hàng & ví nhận chuyển khoản VietQR</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.75}>
              <Ionicons name="close" size={20} color={TEXT_PRIMARY} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Inline Feedback Banner */}
            {feedback ? (
              <View
                style={[
                  styles.feedbackBox,
                  feedback.type === 'success' ? styles.feedbackSuccess : styles.feedbackError,
                ]}
              >
                <Ionicons
                  name={feedback.type === 'success' ? 'checkmark-circle' : 'alert-circle'}
                  size={17}
                  color={feedback.type === 'success' ? '#15803D' : '#DC2626'}
                />
                <Text
                  style={[
                    styles.feedbackText,
                    { color: feedback.type === 'success' ? '#15803D' : '#B91C1C' },
                  ]}
                >
                  {feedback.text}
                </Text>
              </View>
            ) : null}

            {/* Section 1: Saved Bank Accounts */}
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Tài khoản đã lưu</Text>
                <View style={styles.countPill}>
                  <Text style={styles.countPillText}>{accounts.length}</Text>
                </View>
              </View>

              {loading && accounts.length === 0 ? (
                <View style={styles.loadingWrap}>
                  <ActivityIndicator size="small" color={PRIMARY} />
                  <Text style={styles.mutedText}>Đang tải danh sách tài khoản...</Text>
                </View>
              ) : accounts.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Ionicons name="card-outline" size={24} color={TEXT_MUTED} />
                  <Text style={styles.emptyText}>
                    Chưa có tài khoản nhận tiền nào. Thêm tài khoản đầu tiên bên dưới để kích hoạt VietQR.
                  </Text>
                </View>
              ) : (
                accounts.map((acc) => {
                  const meta = findBankMeta(acc.bankId);
                  const isBusy = actionId === acc.id;
                  const isConfirmingDel = confirmDeleteId === acc.id;

                  return (
                    <View
                      key={acc.id}
                      style={[styles.savedCard, acc.isDefault && styles.savedCardDefault]}
                    >
                      <View style={styles.savedCardMain}>
                        <BankLogo
                          bank={meta}
                          failed={Boolean(failedLogos[meta.key])}
                          onError={() => markLogoFailed(meta.key)}
                        />

                        <View style={styles.savedCardCenter}>
                          <View style={styles.savedTitleRow}>
                            <Text style={styles.savedBankName} numberOfLines={1}>
                              {acc.bankName}
                            </Text>
                            {acc.isDefault ? (
                              <View style={styles.defaultPill}>
                                <Text style={styles.defaultPillText}>Mặc định</Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.savedAccountNo}>
                            {formatAccountNoGroups(acc.accountNo)}
                          </Text>
                          <Text style={styles.savedAccountName} numberOfLines={1}>
                            {acc.accountName}
                          </Text>
                        </View>
                      </View>

                      {isConfirmingDel ? (
                        <View style={styles.confirmDelRow}>
                          <Text style={styles.confirmDelText}>Xóa tài khoản này?</Text>
                          <View style={styles.confirmDelBtns}>
                            <TouchableOpacity
                              style={styles.cancelDelBtn}
                              onPress={() => setConfirmDeleteId(null)}
                              disabled={isBusy}
                            >
                              <Text style={styles.cancelDelBtnText}>Huỷ</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.execDelBtn}
                              onPress={() => void handleDelete(acc)}
                              disabled={isBusy}
                            >
                              {isBusy ? (
                                <ActivityIndicator size="small" color="#FFFFFF" />
                              ) : (
                                <Text style={styles.execDelBtnText}>Xóa</Text>
                              )}
                            </TouchableOpacity>
                          </View>
                        </View>
                      ) : (
                        <View style={styles.savedCardFooter}>
                          {!acc.isDefault ? (
                            <TouchableOpacity
                              style={styles.setDefaultBtn}
                              onPress={() => void handleSetDefault(acc)}
                              disabled={isBusy}
                              activeOpacity={0.8}
                            >
                              {isBusy ? (
                                <ActivityIndicator size="small" color={PRIMARY} />
                              ) : (
                                <Text style={styles.setDefaultBtnText}>Đặt mặc định</Text>
                              )}
                            </TouchableOpacity>
                          ) : (
                            <Text style={styles.activeStatusText}>Đang sử dụng cho VietQR</Text>
                          )}

                          <TouchableOpacity
                            style={styles.deleteBtn}
                            onPress={() => setConfirmDeleteId(acc.id)}
                            disabled={isBusy}
                            activeOpacity={0.75}
                          >
                            <Text style={styles.deleteBtnText}>Xóa</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>

            {/* Section 2: Minimalist Fintech Add Account Form */}
            <View style={styles.formCard}>
              <View style={styles.formHeader}>
                <Text style={styles.sectionTitle}>Thêm tài khoản mới</Text>
                <Text style={styles.formSubtitle}>
                  Chọn ngân hàng và nhập thông tin nhận tiền chuyển khoản
                </Text>
              </View>

              {/* 1. Bank / Wallet Selector */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Ngân hàng / Ví nhận tiền</Text>
                <TouchableOpacity
                  style={styles.selectorTrigger}
                  onPress={() => setPickerOpen(true)}
                  activeOpacity={0.8}
                >
                  <BankLogo
                    bank={selectedBank}
                    failed={Boolean(failedLogos[selectedBank.key])}
                    onError={() => markLogoFailed(selectedBank.key)}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectorTitle} numberOfLines={1}>
                      {selectedBank.bankName}
                    </Text>
                    <Text style={styles.selectorMeta}>Mã VietQR: {selectedBank.bankId}</Text>
                  </View>
                  <Ionicons name="chevron-down" size={18} color={TEXT_MUTED} />
                </TouchableOpacity>
              </View>

              {/* 2. Account Number */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Số tài khoản</Text>
                <TextInput
                  style={[
                    styles.input,
                    styles.accountNoInput,
                    accountNo ? styles.inputFilled : styles.inputEmpty,
                    focusedField === 'accountNo' && styles.inputFocused,
                  ]}
                  value={accountNo}
                  onChangeText={handleAccountNoChange}
                  onFocus={() => setFocusedField('accountNo')}
                  onBlur={() => setFocusedField(null)}
                  keyboardType="default"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  placeholder="Nhập số tài khoản nhận tiền"
                  placeholderTextColor={TEXT_PLACEHOLDER}
                />
              </View>

              {/* 3. Account Holder Name (auto uppercase ASCII while typing) */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Tên chủ tài khoản</Text>
                <TextInput
                  style={[
                    styles.input,
                    accountName ? styles.inputFilled : styles.inputEmpty,
                    focusedField === 'accountName' && styles.inputFocused,
                  ]}
                  value={accountName}
                  onChangeText={handleAccountNameChange}
                  onFocus={() => setFocusedField('accountName')}
                  onBlur={() => setFocusedField(null)}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  placeholder="VD: NGUYEN VAN A"
                  placeholderTextColor={TEXT_PLACEHOLDER}
                />
              </View>

              {/* 4. Default Toggle Row */}
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchTitle}>Đặt làm tài khoản mặc định</Text>
                  <Text style={styles.switchDesc}>
                    Tự động dùng tài khoản này khi tạo mã VietQR cho đơn mới
                  </Text>
                </View>
                <Switch
                  value={setAsDefault}
                  onValueChange={setSetAsDefault}
                  trackColor={{ false: '#CBD5E1', true: '#FBD5C6' }}
                  thumbColor={setAsDefault ? PRIMARY : '#FFFFFF'}
                />
              </View>

              {/* Full-width Save CTA */}
              <TouchableOpacity
                style={[styles.saveBtn, saving && { opacity: 0.72 }]}
                onPress={() => void handleAddAccount()}
                disabled={saving}
                activeOpacity={0.88}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveBtnText}>Lưu tài khoản</Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Searchable 3-Column Logo Grid Bank Picker Overlay */}
          {pickerOpen ? (
            <View style={styles.pickerOverlay}>
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>Chọn ngân hàng / ví nhận tiền</Text>
                <TouchableOpacity
                  onPress={() => {
                    setPickerOpen(false);
                    setBankSearch('');
                  }}
                  style={styles.closeBtn}
                >
                  <Ionicons name="close" size={20} color={TEXT_PRIMARY} />
                </TouchableOpacity>
              </View>

              <View style={styles.pickerSearchWrap}>
                <Ionicons name="search" size={17} color={TEXT_MUTED} />
                <TextInput
                  style={[
                    styles.pickerSearchInput,
                    bankSearch ? styles.inputFilled : styles.inputEmpty,
                  ]}
                  value={bankSearch}
                  onChangeText={setBankSearch}
                  placeholder="Tìm ngân hàng theo tên hoặc mã (MB, VCB...)"
                  placeholderTextColor={TEXT_PLACEHOLDER}
                  autoCorrect={false}
                />
                {bankSearch ? (
                  <TouchableOpacity onPress={() => setBankSearch('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={17} color="#94A3B8" />
                  </TouchableOpacity>
                ) : null}
              </View>

              <ScrollView
                style={styles.pickerScroll}
                contentContainerStyle={styles.pickerGridContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {filteredBankRows.length === 0 ? (
                  <Text style={styles.pickerEmpty}>
                    Không tìm thấy ngân hàng khớp &ldquo;{bankSearch}&rdquo;.
                  </Text>
                ) : (
                  filteredBankRows.map((row, rowIdx) => (
                    <View key={`row-${rowIdx}`} style={styles.gridRow}>
                      {row.map((bank, colIdx) => {
                        if (!bank) {
                          return <View key={`spacer-${rowIdx}-${colIdx}`} style={styles.gridSpacer} />;
                        }
                        const isSelected = selectedBankKey === bank.key;
                        return (
                          <TouchableOpacity
                            key={bank.key}
                            style={[styles.gridItem, isSelected && styles.gridItemSelected]}
                            onPress={() => {
                              setSelectedBankKey(bank.key);
                              setPickerOpen(false);
                              setBankSearch('');
                            }}
                            activeOpacity={0.8}
                          >
                            <BankLogo
                              bank={bank}
                              failed={Boolean(failedLogos[bank.key])}
                              onError={() => markLogoFailed(bank.key)}
                              variant="grid"
                            />
                            <Text
                              style={[
                                styles.gridBankName,
                                isSelected && styles.gridBankNameSelected,
                              ]}
                              numberOfLines={1}
                            >
                              {bank.bankName}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ))
                )}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.54)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Platform.OS === 'web' ? 20 : 12,
  },
  sheet: {
    width: '100%',
    maxWidth: 500,
    maxHeight: '92%',
    backgroundColor: CANVAS_BG,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  title: { ...TYPOGRAPHY.modalTitle },
  subtitle: { ...TYPOGRAPHY.subText, marginTop: 2 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: SURFACE,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: BORDER,
  },
  body: { gap: 16, paddingBottom: 8 },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  feedbackSuccess: { backgroundColor: '#DCFCE7' },
  feedbackError: { backgroundColor: '#FEE2E2' },
  feedbackText: { flex: 1, ...TYPOGRAPHY.fieldLabel },
  section: { gap: 10 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { ...TYPOGRAPHY.sectionTitle },
  countPill: {
    backgroundColor: PRIMARY_SOFT,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countPillText: { ...TYPOGRAPHY.actionPill, color: PRIMARY_DARK },
  loadingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 84,
    backgroundColor: SURFACE,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
  },
  mutedText: { ...TYPOGRAPHY.subText },
  emptyBox: {
    backgroundColor: SURFACE,
    borderRadius: 16,
    padding: 16,
    minHeight: 84,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: BORDER,
  },
  emptyText: { ...TYPOGRAPHY.subText, textAlign: 'center', lineHeight: 18 },
  // Unified 48x48 Bank & Wallet Logo Container
  logoBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImg: {
    width: '100%',
    height: '100%',
  },
  momoInnerIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#D82D8B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  momoInnerText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 11.5,
    letterSpacing: 0.3,
  },
  momoInnerSecondLine: {
    marginTop: -1,
  },
  fallbackInnerIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackInnerText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  // Borderless spacious logo stage for 3-column Bank Picker Grid
  gridLogoStage: {
    width: '100%',
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridLogoImg: {
    width: '88%',
    height: 42,
  },
  momoGridIcon: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: '#D82D8B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  momoGridText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 13.5,
    letterSpacing: 0.4,
  },
  momoGridSecondLine: {
    marginTop: -1,
  },
  fallbackGridIcon: {
    width: 42,
    height: 42,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackGridText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  // Saved Account Cards
  savedCard: {
    backgroundColor: SURFACE,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: BORDER,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  savedCardDefault: {
    borderColor: PRIMARY,
    borderWidth: 1.5,
  },
  savedCardMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  savedCardCenter: { flex: 1, gap: 2 },
  savedTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  savedBankName: { ...TYPOGRAPHY.primaryValue },
  defaultPill: {
    backgroundColor: PRIMARY,
    paddingHorizontal: 9,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  defaultPillText: { ...TYPOGRAPHY.actionPill, color: '#FFFFFF' },
  savedAccountNo: { ...TYPOGRAPHY.primaryValue, letterSpacing: 0.5 },
  savedAccountName: { ...TYPOGRAPHY.fieldLabel },
  savedCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  setDefaultBtn: {
    backgroundColor: PRIMARY_SOFT,
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 10,
  },
  setDefaultBtnText: { ...TYPOGRAPHY.actionPill, color: PRIMARY_DARK },
  activeStatusText: { ...TYPOGRAPHY.actionPill, color: '#15803D' },
  deleteBtn: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 10,
  },
  deleteBtnText: { ...TYPOGRAPHY.actionPill, color: '#DC2626' },
  confirmDelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#FEE2E2',
  },
  confirmDelText: { ...TYPOGRAPHY.actionPill, color: '#B91C1C', flex: 1 },
  confirmDelBtns: { flexDirection: 'row', gap: 6 },
  cancelDelBtn: {
    backgroundColor: CANVAS_BG,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: BORDER,
  },
  cancelDelBtnText: { ...TYPOGRAPHY.actionPill, color: TEXT_PRIMARY },
  execDelBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 9,
  },
  execDelBtnText: { ...TYPOGRAPHY.actionPill, color: '#FFFFFF' },
  // Minimalist Fintech Add Form
  formCard: {
    backgroundColor: SURFACE,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: BORDER,
    gap: 15,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  formHeader: { gap: 3 },
  formSubtitle: { ...TYPOGRAPHY.subText },
  fieldGroup: { gap: 6 },
  fieldLabel: { ...TYPOGRAPHY.fieldLabel },
  selectorTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    backgroundColor: CANVAS_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  selectorTitle: { ...TYPOGRAPHY.primaryValue },
  selectorMeta: { ...TYPOGRAPHY.subText, marginTop: 1 },
  input: {
    height: 50,
    backgroundColor: CANVAS_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 14,
    fontSize: TYPOGRAPHY.primaryValue.fontSize,
    color: TEXT_PRIMARY,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  inputFilled: {
    fontWeight: TYPOGRAPHY.primaryValue.fontWeight,
  },
  inputEmpty: {
    fontWeight: TYPOGRAPHY.primaryPlaceholder.fontWeight,
  },
  accountNoInput: {
    letterSpacing: 0.5,
  },
  inputFocused: {
    borderColor: PRIMARY,
    borderWidth: 1.5,
    backgroundColor: SURFACE,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: CANVAS_BG,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: BORDER,
  },
  switchTitle: { ...TYPOGRAPHY.fieldLabel },
  switchDesc: { ...TYPOGRAPHY.subText, marginTop: 1 },
  saveBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PRIMARY,
    borderRadius: 14,
    height: 50,
    marginTop: 2,
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 3,
  },
  saveBtnText: { ...TYPOGRAPHY.primaryButton },
  // 3-Column Logo Grid Picker Overlay
  pickerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: SURFACE,
    padding: 18,
    gap: 12,
    zIndex: 20,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerTitle: { ...TYPOGRAPHY.modalTitle },
  pickerSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 46,
    backgroundColor: CANVAS_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 12,
  },
  pickerSearchInput: {
    flex: 1,
    fontSize: TYPOGRAPHY.primaryValue.fontSize,
    color: TEXT_PRIMARY,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  pickerScroll: { flex: 1 },
  pickerGridContent: { gap: 10, paddingBottom: 14 },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  gridSpacer: {
    flex: 1,
  },
  gridItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 6,
    borderRadius: 14,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
  },
  gridItemSelected: {
    borderColor: PRIMARY,
    borderWidth: 1.5,
    backgroundColor: PRIMARY_TINT,
  },
  gridBankName: {
    ...TYPOGRAPHY.actionPill,
    color: TEXT_PRIMARY,
    textAlign: 'center',
  },
  gridBankNameSelected: {
    color: PRIMARY_DARK,
  },
  pickerEmpty: {
    ...TYPOGRAPHY.subText,
    textAlign: 'center',
    paddingVertical: 20,
  },
});
