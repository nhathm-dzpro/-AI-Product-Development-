import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Link, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { FontAwesome6, Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';

const LOGO_SOURCE = require('../../assets/images/logo-aln.png');

const TERRACOTTA = '#E85D2A';
const TERRACOTTA_DARK = '#C9491B';
const HEADER_BG = '#FAF7F2';
const TEXT_DARK = '#1F1A17';
const TEXT_MUTED = '#75685E';
const BORDER_DEFAULT = '#E5E7EB';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^(\+84|84|0)[0-9]{8,10}$/;

const schema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập Gmail hoặc số điện thoại')
    .refine(
      (val) => {
        const cleanedPhone = val.replace(/[\s.-]/g, '');
        return EMAIL_REGEX.test(val) || PHONE_REGEX.test(cleanedPhone);
      },
      { message: 'Vui lòng nhập đúng định dạng Email hoặc Số điện thoại (VD: 0905...)' }
    ),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

type LoginForm = z.infer<typeof schema>;

export default function LoginScreen() {
  const { signIn, isLoading } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [focusedField, setFocusedField] = useState<'identifier' | 'password' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<LoginForm>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: '', password: '' },
  });

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({ pathname: '/', params: { page: 'welcome' } });
    }
  };

  const handleForgotPassword = () => {
    setErrorMsg(null);
    setInfoMsg(
      'Để đảm bảo an toàn tài khoản nội bộ ALNrestaurant, vui lòng liên hệ Quản lý / Admin nhà hàng để được cấp lại mật khẩu mới.'
    );
  };

  const onSubmit = async (values: LoginForm) => {
    setErrorMsg(null);
    setInfoMsg(null);
    setSuccessMsg(null);
    try {
      await signIn(values.identifier, values.password, rememberMe);
      setSuccessMsg('Đăng nhập thành công! Đang chuyển vào hệ thống...');
      router.replace('/(tabs)');
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Đăng nhập không thành công. Vui lòng kiểm tra lại thông tin.';
      setErrorMsg(msg);
    }
  };

  return (
    <View style={styles.outerWrapper}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.frame} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.flexOne}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Top Brand Header (~32% height) */}
            <View style={styles.brandHeader}>
              <View style={styles.topNavRow}>
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={handleBack}
                  activeOpacity={0.75}
                  accessibilityLabel="Quay lại"
                >
                  <FontAwesome6 name="chevron-left" size={15} color={TEXT_DARK} />
                </TouchableOpacity>
              </View>

              <View style={styles.brandCenter}>
                <View style={styles.logoCircle}>
                  <Image source={LOGO_SOURCE} style={styles.logoImage} resizeMode="contain" />
                </View>
                <Text style={styles.brandName}>ALNrestaurant</Text>
                <Text style={styles.brandTagline}>Vận hành nhà hàng & Gọi món thông minh</Text>
              </View>
            </View>

            {/* Bottom White Rounded Form Sheet */}
            <View style={styles.formSheet}>
              <View style={styles.formHeader}>
                <Text style={styles.formTitle}>Đăng nhập</Text>
                <Text style={styles.formSubtitle}>
                  Chào mừng trở lại! Nhập Gmail hoặc số điện thoại để tiếp tục.
                </Text>
              </View>

              {/* Inline Feedback Banners (Web & Mobile) */}
              {errorMsg ? (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={18} color="#DC2626" />
                  <Text style={styles.errorBannerText}>{errorMsg}</Text>
                </View>
              ) : null}

              {infoMsg ? (
                <View style={styles.infoBanner}>
                  <Ionicons name="information-circle" size={18} color={TERRACOTTA_DARK} />
                  <Text style={styles.infoBannerText}>{infoMsg}</Text>
                </View>
              ) : null}

              {successMsg ? (
                <View style={styles.successBanner}>
                  <Ionicons name="checkmark-circle" size={18} color="#15803D" />
                  <Text style={styles.successBannerText}>{successMsg}</Text>
                </View>
              ) : null}

              <View style={styles.formFields}>
                {/* Field 1: Email hoặc Số điện thoại */}
                <Controller
                  control={control}
                  name="identifier"
                  render={({ field: { onChange, onBlur, value }, fieldState }) => (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Email hoặc Số điện thoại</Text>
                      <View
                        style={[
                          styles.inputPill,
                          focusedField === 'identifier' && styles.inputPillFocused,
                          fieldState.error && styles.inputPillError,
                        ]}
                      >
                        <Ionicons
                          name="person-outline"
                          size={18}
                          color={focusedField === 'identifier' ? TERRACOTTA : '#9CA3AF'}
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={styles.input}
                          autoCapitalize="none"
                          autoCorrect={false}
                          keyboardType="email-address"
                          placeholder="Nhập Gmail hoặc số điện thoại"
                          placeholderTextColor="#9CA3AF"
                          value={value}
                          onChangeText={(t) => {
                            setErrorMsg(null);
                            onChange(t);
                          }}
                          onFocus={() => setFocusedField('identifier')}
                          onBlur={() => {
                            setFocusedField(null);
                            onBlur();
                          }}
                          returnKeyType="next"
                        />
                      </View>
                      {fieldState.error?.message ? (
                        <Text style={styles.fieldError}>{fieldState.error.message}</Text>
                      ) : null}
                    </View>
                  )}
                />

                {/* Field 2: Mật khẩu */}
                <Controller
                  control={control}
                  name="password"
                  render={({ field: { onChange, onBlur, value }, fieldState }) => (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Mật khẩu</Text>
                      <View
                        style={[
                          styles.inputPill,
                          focusedField === 'password' && styles.inputPillFocused,
                          fieldState.error && styles.inputPillError,
                        ]}
                      >
                        <Ionicons
                          name="lock-closed-outline"
                          size={18}
                          color={focusedField === 'password' ? TERRACOTTA : '#9CA3AF'}
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={styles.input}
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          placeholder="Nhập mật khẩu"
                          placeholderTextColor="#9CA3AF"
                          value={value}
                          onChangeText={(t) => {
                            setErrorMsg(null);
                            onChange(t);
                          }}
                          onFocus={() => setFocusedField('password')}
                          onBlur={() => {
                            setFocusedField(null);
                            onBlur();
                          }}
                          returnKeyType="done"
                          onSubmitEditing={() => void handleSubmit(onSubmit)()}
                        />
                        <TouchableOpacity
                          onPress={() => setShowPassword((prev) => !prev)}
                          style={styles.eyeButton}
                          hitSlop={8}
                          accessibilityLabel={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        >
                          <Ionicons
                            name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                            size={19}
                            color="#6B7280"
                          />
                        </TouchableOpacity>
                      </View>
                      {fieldState.error?.message ? (
                        <Text style={styles.fieldError}>{fieldState.error.message}</Text>
                      ) : null}
                    </View>
                  )}
                />

                {/* Remember Me & Forgot Password Row */}
                <View style={styles.optionsRow}>
                  <TouchableOpacity
                    style={styles.rememberRow}
                    onPress={() => setRememberMe((prev) => !prev)}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                      {rememberMe ? <Ionicons name="checkmark" size={13} color="#FFFFFF" /> : null}
                    </View>
                    <Text style={styles.rememberText}>Ghi nhớ đăng nhập</Text>
                  </TouchableOpacity>

                  <TouchableOpacity onPress={handleForgotPassword} activeOpacity={0.75}>
                    <Text style={styles.forgotText}>Quên mật khẩu?</Text>
                  </TouchableOpacity>
                </View>

                {/* Primary Submit Pill Button */}
                <TouchableOpacity
                  style={[styles.primaryBtn, isLoading && styles.primaryBtnDisabled]}
                  onPress={() => void handleSubmit(onSubmit)()}
                  disabled={isLoading}
                  activeOpacity={0.88}
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Đăng nhập</Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Bottom Switch to Register */}
              <View style={styles.footerSwitch}>
                <Text style={styles.footerText}>Chưa có tài khoản? </Text>
                <Link href="/(auth)/register" asChild>
                  <TouchableOpacity activeOpacity={0.75}>
                    <Text style={styles.footerLink}>Đăng ký ngay</Text>
                  </TouchableOpacity>
                </Link>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? '#F2ECE4' : HEADER_BG,
    alignItems: Platform.OS === 'web' ? 'center' : 'stretch',
  },
  frame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 460 : undefined,
    backgroundColor: HEADER_BG,
    ...(Platform.OS === 'web'
      ? {
          shadowColor: '#1F1A17',
          shadowOffset: { width: 0, height: 12 },
          shadowOpacity: 0.1,
          shadowRadius: 32,
        }
      : {}),
  },
  flexOne: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
  },
  brandHeader: {
    backgroundColor: HEADER_BG,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    minHeight: 230,
    justifyContent: 'space-between',
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#EDE4DA',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  brandCenter: {
    alignItems: 'center',
    marginTop: 6,
  },
  logoCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    borderWidth: 2,
    borderColor: '#FDE3D7',
    shadowColor: TERRACOTTA,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 4,
    overflow: 'hidden',
  },
  logoImage: {
    width: 68,
    height: 68,
  },
  brandName: {
    marginTop: 12,
    fontSize: 22,
    fontWeight: '900',
    color: TERRACOTTA,
    letterSpacing: 0.3,
  },
  brandTagline: {
    marginTop: 3,
    fontSize: 12.5,
    color: TEXT_MUTED,
    fontWeight: '500',
  },
  formSheet: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 32,
    shadowColor: '#2A1E18',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 8,
  },
  formHeader: {
    marginBottom: 20,
  },
  formTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: TEXT_DARK,
  },
  formSubtitle: {
    marginTop: 6,
    fontSize: 13.5,
    color: TEXT_MUTED,
    lineHeight: 20,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#B91C1C',
    fontWeight: '600',
    lineHeight: 18,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFF3ED',
    borderWidth: 1,
    borderColor: '#FBD5C6',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 12.5,
    color: TERRACOTTA_DARK,
    fontWeight: '600',
    lineHeight: 18,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#DCFCE7',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
  },
  successBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#15803D',
    fontWeight: '700',
  },
  formFields: {
    gap: 16,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXT_DARK,
    marginLeft: 4,
  },
  inputPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: BORDER_DEFAULT,
    backgroundColor: '#FAFAFA',
    paddingHorizontal: 16,
  },
  inputPillFocused: {
    borderColor: TERRACOTTA,
    backgroundColor: '#FFFFFF',
  },
  inputPillError: {
    borderColor: '#DC2626',
    backgroundColor: '#FFFBFB',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14.5,
    color: TEXT_DARK,
    paddingVertical: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  eyeButton: {
    paddingLeft: 8,
    paddingVertical: 4,
  },
  fieldError: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    marginLeft: 8,
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 4,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: TERRACOTTA,
    borderColor: TERRACOTTA,
  },
  rememberText: {
    fontSize: 13,
    color: TEXT_MUTED,
    fontWeight: '600',
  },
  forgotText: {
    fontSize: 13,
    color: TERRACOTTA,
    fontWeight: '700',
  },
  primaryBtn: {
    height: 54,
    borderRadius: 28,
    backgroundColor: TERRACOTTA,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    shadowColor: TERRACOTTA,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
  },
  primaryBtnDisabled: {
    opacity: 0.72,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  footerSwitch: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 26,
  },
  footerText: {
    fontSize: 13.5,
    color: TEXT_MUTED,
  },
  footerLink: {
    fontSize: 13.5,
    color: TERRACOTTA,
    fontWeight: '800',
  },
});
