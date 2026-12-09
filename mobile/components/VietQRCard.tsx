import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SvgUri } from 'react-native-svg';
import type { VietQRPaymentInfo } from '../services';
import { formatVND } from '../utils/format';

const TERRACOTTA = '#E85D2A';
const TERRACOTTA_DARK = '#C9491B';
const CREAM_BG = '#FAF7F2';
const BORDER_WARM = '#EBE0D4';
const TEXT_DARK = '#2A1E18';
const TEXT_MUTED = '#75655C';

interface VietQRCardProps {
  data: VietQRPaymentInfo | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  compact?: boolean;
}

export function VietQRCard({ data, loading, error, onRetry, compact = false }: VietQRCardProps) {
  const [imgLoading, setImgLoading] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [copiedAccount, setCopiedAccount] = useState(false);

  const handleCopyAccount = async (accountNo: string) => {
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(accountNo);
        setCopiedAccount(true);
        setTimeout(() => setCopiedAccount(false), 2000);
        return;
      }
      // Mobile Expo Go safe fallback without extra native module dependencies
      await Share.share({ message: accountNo });
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      // User dismissed share sheet or clipboard denied
    }
  };

  if (loading) {
    return (
      <View style={styles.stateBox}>
        <ActivityIndicator size="large" color={TERRACOTTA} />
        <Text style={styles.stateText}>Đang khởi tạo mã VietQR động...</Text>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.errorBox}>
        <Ionicons name="alert-circle-outline" size={32} color="#DC2626" />
        <Text style={styles.errorText}>{error || 'Không thể tải mã VietQR cho đơn hàng này.'}</Text>
        {onRetry ? (
          <TouchableOpacity style={styles.retryBtn} onPress={onRetry} activeOpacity={0.8}>
            <Ionicons name="refresh" size={15} color="#FFFFFF" />
            <Text style={styles.retryBtnText}>Tải lại mã QR</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  const imageUri = retryKey > 0 ? `${data.qrUrl}&r=${retryKey}` : data.qrUrl;

  return (
    <View style={styles.card}>
      {/* Top VietQR Banner */}
      <View style={styles.topRow}>
        <View style={styles.badge}>
          <Ionicons name="qr-code" size={14} color={TERRACOTTA} />
          <Text style={styles.badgeText}>VietQR · MoMo & Mọi Ngân Hàng VN</Text>
        </View>
        <Text style={styles.amountHighlight}>{formatVND(data.amount)}</Text>
      </View>

      {/* Dynamic QR Image Frame */}
      <View style={[styles.qrFrame, compact && styles.qrFrameCompact]}>
        {imgError ? (
          <View style={styles.imgFallback}>
            <Ionicons name="cloud-offline-outline" size={36} color={TEXT_MUTED} />
            <Text style={styles.imgFallbackText}>Không tải được ảnh VietQR</Text>
            <TouchableOpacity
              style={styles.retrySmallBtn}
              onPress={() => {
                setImgError(false);
                setImgLoading(true);
                setRetryKey((k) => k + 1);
              }}
            >
              <Text style={styles.retrySmallText}>Thử lại</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {Platform.OS === 'web' ? (
              <Image
                key={imageUri}
                source={{ uri: imageUri }}
                style={[styles.qrImage, compact && styles.qrImageCompact]}
                resizeMode="contain"
                onLoadStart={() => setImgLoading(true)}
                onLoadEnd={() => setImgLoading(false)}
                onError={() => {
                  setImgLoading(false);
                  setImgError(true);
                }}
              />
            ) : (
              <SvgUri
                key={imageUri}
                uri={imageUri}
                width="100%"
                height={compact ? 220 : 265}
                onLoad={() => setImgLoading(false)}
                onError={() => {
                  setImgLoading(false);
                  setImgError(true);
                }}
              />
            )}
            {imgLoading ? (
              <View style={styles.imgLoaderOverlay}>
                <ActivityIndicator size="small" color={TERRACOTTA} />
                <Text style={styles.imgLoaderText}>Đang tải ảnh QR...</Text>
              </View>
            ) : null}
          </>
        )}
      </View>

      {/* Basic Receiving Account Details */}
      <View style={styles.infoBox}>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Ngân hàng</Text>
          <Text style={styles.infoValue}>
            {data.bankName && data.bankName !== data.bankId
              ? `${data.bankName} (${data.bankId})`
              : data.bankId}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Chủ tài khoản</Text>
          <Text style={styles.infoValue}>{data.accountName}</Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Số tài khoản</Text>
          <View style={styles.copyValueRow}>
            <Text style={styles.infoValueBold}>{data.accountNo}</Text>
            <TouchableOpacity
              style={styles.copyBtn}
              onPress={() => void handleCopyAccount(data.accountNo)}
              activeOpacity={0.75}
            >
              <Ionicons
                name={copiedAccount ? 'checkmark' : 'copy-outline'}
                size={13}
                color={copiedAccount ? '#15803D' : TERRACOTTA}
              />
              <Text
                style={[
                  styles.copyBtnText,
                  copiedAccount && { color: '#15803D' },
                ]}
              >
                {copiedAccount ? 'Đã chép' : 'Sao chép'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <Text style={styles.hintText}>
        Mở MoMo hoặc ứng dụng ngân hàng bất kỳ, chọn Quét mã QR để thanh toán đúng số tiền đơn hàng.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: BORDER_WARM,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF1EB',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: TERRACOTTA_DARK,
  },
  amountHighlight: {
    fontSize: 17,
    fontWeight: '900',
    color: TERRACOTTA,
  },
  qrFrame: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_WARM,
    padding: 8,
    minHeight: 260,
    position: 'relative',
    overflow: 'hidden',
  },
  qrFrameCompact: {
    minHeight: 220,
  },
  qrImage: {
    width: '100%',
    height: 250,
  },
  qrImageCompact: {
    height: 210,
  },
  imgLoaderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.86)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  imgLoaderText: {
    fontSize: 12.5,
    color: TEXT_MUTED,
    fontWeight: '600',
  },
  imgFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    gap: 8,
  },
  imgFallbackText: {
    fontSize: 13,
    color: TEXT_MUTED,
    fontWeight: '600',
  },
  retrySmallBtn: {
    backgroundColor: TERRACOTTA,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  retrySmallText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  infoBox: {
    backgroundColor: CREAM_BG,
    borderRadius: 12,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  infoLabel: {
    fontSize: 12,
    color: TEXT_MUTED,
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 12.5,
    color: TEXT_DARK,
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
  },
  infoValueBold: {
    fontSize: 13,
    color: TEXT_DARK,
    fontWeight: '800',
  },
  copyValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  copyBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: TERRACOTTA,
  },
  hintText: {
    fontSize: 11.5,
    color: TEXT_MUTED,
    textAlign: 'center',
    lineHeight: 16,
  },
  stateBox: {
    backgroundColor: CREAM_BG,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: BORDER_WARM,
  },
  stateText: {
    fontSize: 13,
    color: TEXT_MUTED,
    fontWeight: '600',
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    fontSize: 13,
    color: '#B91C1C',
    fontWeight: '600',
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: TERRACOTTA,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    marginTop: 4,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
});
