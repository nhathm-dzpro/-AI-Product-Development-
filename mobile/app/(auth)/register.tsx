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
const HEADER_BG = '#FAF7F2';
const TEXT_DARK = '#1F1A17';
const TEXT_MUTED = '#75685E';
const BORDER_DEFAULT = '#E5E7EB';

const PHONE_REGEX = /^(\+84|84|0)[0-9]{8,10}$/;

const schema = z
  .object({
    name: z.string().trim().min(2, 'Họ và tên cần tối thiểu 2 ký tự'),
    email: z.string().trim().email('Địa chỉ email không hợp lệ (VD: example@gmail.com)'),
    phone: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập số điện thoại')
      .refine((val) => PHONE_REGEX.test(val.replace(/[\s.-]/g, '')), {
        message: 'Số điện thoại không hợp lệ (VD: 0905123456)',
      }),
    password: z.string().min(6, 'Mật khẩu cần tối thiểu 6 ký tự'),
    confirmPassword: z.string().min(6, 'Vui lòng nhập lại mật khẩu'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  });

type RegisterForm = z.infer<typeof schema>;
type FocusField = 'name' | 'email' | 'phone' | 'password' | 'confirmPassword' | null;

export default function RegisterScreen() {
  const { signUp, isLoading } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [focusedField, setFocusedField] = useState<FocusField>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<RegisterForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(auth)/login');
    }
  };

  const onSubmit = async (values: RegisterForm) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!agreedTerms) {
      setErrorMsg('Vui lòng đồng ý với Điều khoản sử dụng hệ thống nhà hàng ALNrestaurant.');
      return;
    }

    try {
      await signUp(values.name, values.email, values.password, values.phone);
      setSuccessMsg('Đăng ký tài khoản thành công! Đang chuyển vào hệ thống...');
      router.replace('/(tabs)');
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Đăng ký không thành công. Vui lòng thử lại.';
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
            {/* Top Brand Header (~30% height) */}
            <View style={styles.brandHeader}>
              <View style={styles.topNavRow}>
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={handleBack}
                  activeOpacity={0.75}
                  accessibilityLabel="Quay lại đăng nhập"
                >
                  <FontAwesome6 name="chevron-left" size={15} color={TEXT_DARK} />
                </TouchableOpacity>
              </View>

              <View style={styles.brandCenter}>
                <View style={styles.logoCircle}>
                  <Image source={LOGO_SOURCE} style={styles.logoImage} resizeMode="contain" />
                </View>
                <Text style={styles.brandName}>ALNrestaurant</Text>
                <Text style={styles.brandTagline}>Tạo tài khoản nhân viên hệ thống</Text>
              </View>
            </View>

            {/* Bottom White Rounded Form Sheet */}
            <View style={styles.formSheet}>
              <View style={styles.formHeader}>
                <Text style={styles.formTitle}>Đăng ký tài khoản</Text>
                <Text style={styles.formSubtitle}>
                  Điền đầy đủ thông tin bên dưới để đăng ký bằng Gmail và số điện thoại.
                </Text>
              </View>

              {errorMsg ? (
                <View style={styles.errorBanner}>
                  <Ionicons name="alert-circle" size={18} color="#DC2626" />
                  <Text style={styles.errorBannerText}>{errorMsg}</Text>
                </View>
              ) : null}

              {successMsg ? (
                <View style={styles.successBanner}>
                  <Ionicons name="checkmark-circle" size={18} color="#15803D" />
                  <Text style={styles.successBannerText}>{successMsg}</Text>
                </View>
              ) : null}

              <View style={styles.formFields}>
                {/* 1. Họ và tên */}
                <Controller
                  control={control}
                  name="name"
                  render={({ field: { onChange, onBlur, value }, fieldState }) => (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Họ và tên</Text>
                      <View
                        style={[
                          styles.inputPill,
                          focusedField === 'name' && styles.inputPillFocused,
                          fieldState.error && styles.inputPillError,
                        ]}
                      >
                        <Ionicons
                          name="person-outline"
                          size={18}
                          color={focusedField === 'name' ? TERRACOTTA : '#9CA3AF'}
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={styles.input}
                          placeholder="Nhập họ và tên"
                          placeholderTextColor="#9CA3AF"
                          value={value}
                          onChangeText={(t) => {
                            setErrorMsg(null);
                            onChange(t);
                          }}
                          onFocus={() => setFocusedField('name')}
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

                {/* 2. Email (Gmail) */}
                <Controller
                  control={control}
                  name="email"
                  render={({ field: { onChange, onBlur, value }, fieldState }) => (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Email (Gmail)</Text>
                      <View
                        style={[
                          styles.inputPill,
                          focusedField === 'email' && styles.inputPillFocused,
                          fieldState.error && styles.inputPillError,
                        ]}
                      >
                        <Ionicons
                          name="mail-outline"
                          size={18}
                          color={focusedField === 'email' ? TERRACOTTA : '#9CA3AF'}
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={styles.input}
                          autoCapitalize="none"
                          autoCorrect={false}
                          keyboardType="email-address"
                          placeholder="example@gmail.com"
                          placeholderTextColor="#9CA3AF"
                          value={value}
                          onChangeText={(t) => {
                            setErrorMsg(null);
                            onChange(t);
                          }}
                          onFocus={() => setFocusedField('email')}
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

                {/* 3. Số điện thoại */}
                <Controller
                  control={control}
                  name="phone"
                  render={({ field: { onChange, onBlur, value }, fieldState }) => (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Số điện thoại</Text>
                      <View
                        style={[
                          styles.inputPill,
                          focusedField === 'phone' && styles.inputPillFocused,
                          fieldState.error && styles.inputPillError,
                        ]}
                      >
                        <Ionicons
                          name="call-outline"
                          size={18}
                          color={focusedField === 'phone' ? TERRACOTTA : '#9CA3AF'}
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={styles.input}
                          keyboardType="phone-pad"
                          placeholder="Nhập số điện thoại (VD: 0905...)"
                          placeholderTextColor="#9CA3AF"
                          value={value}
                          onChangeText={(t) => {
                            setErrorMsg(null);
                            onChange(t);
                          }}
                          onFocus={() => setFocusedField('phone')}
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

                {/* 4. Mật khẩu */}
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
                          placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)"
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
                          returnKeyType="next"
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

                {/* 5. Xác nhận mật khẩu */}
                <Controller
                  control={control}
                  name="confirmPassword"
                  render={({ field: { onChange, onBlur, value }, fieldState }) => (
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Xác nhận mật khẩu</Text>
                      <View
                        style={[
                          styles.inputPill,
                          focusedField === 'confirmPassword' && styles.inputPillFocused,
                          fieldState.error && styles.inputPillError,
                        ]}
                      >
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={18}
                          color={focusedField === 'confirmPassword' ? TERRACOTTA : '#9CA3AF'}
                          style={styles.inputIcon}
                        />
                        <TextInput
                          style={styles.input}
                          secureTextEntry={!showConfirm}
                          autoCapitalize="none"
                          autoCorrect={false}
                          placeholder="Nhập lại mật khẩu"
                          placeholderTextColor="#9CA3AF"
                          value={value}
                          onChangeText={(t) => {
                            setErrorMsg(null);
                            onChange(t);
                          }}
                          onFocus={() => setFocusedField('confirmPassword')}
                          onBlur={() => {
                            setFocusedField(null);
                            onBlur();
                          }}
                          returnKeyType="done"
                          onSubmitEditing={() => void handleSubmit(onSubmit)()}
                        />
                        <TouchableOpacity
                          onPress={() => setShowConfirm((prev) => !prev)}
                          style={styles.eyeButton}
                          hitSlop={8}
                          accessibilityLabel={
                            showConfirm ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'
                          }
                        >
                          <Ionicons
                            name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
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

                {/* Terms Agreement Checkbox */}
                <TouchableOpacity
                  style={styles.termsRow}
                  onPress={() => {
                    setErrorMsg(null);
                    setAgreedTerms((prev) => !prev);
                  }}
                  activeOpacity={0.75}
                >
                  <View style={[styles.checkbox, agreedTerms && styles.checkboxChecked]}>
                    {agreedTerms ? <Ionicons name="checkmark" size={13} color="#FFFFFF" /> : null}
                  </View>
                  <Text style={styles.termsText}>
                    Tôi đồng ý với{' '}
                    <Text style={styles.termsHighlight}>Điều khoản sử dụng</Text> hệ thống nhà hàng
                    ALNrestaurant.
                  </Text>
                </TouchableOpacity>

                {/* Primary Register Pill Button */}
                <TouchableOpacity
                  style={[styles.primaryBtn, isLoading && styles.primaryBtnDisabled]}
                  onPress={() => void handleSubmit(onSubmit)()}
                  disabled={isLoading}
                  activeOpacity={0.88}
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.primaryBtnText}>Đăng ký</Text>
                  )}
                </TouchableOpacity>
              </View>

              {/* Bottom Switch to Login */}
              <View style={styles.footerSwitch}>
                <Text style={styles.footerText}>Đã có tài khoản? </Text>
                <Link href="/(auth)/login" asChild>
                  <TouchableOpacity activeOpacity={0.75}>
                    <Text style={styles.footerLink}>Đăng nhập</Text>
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
    paddingBottom: 22,
    minHeight: 205,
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
    marginTop: 4,
  },
  logoCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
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
    width: 60,
    height: 60,
  },
  brandName: {
    marginTop: 10,
    fontSize: 21,
    fontWeight: '900',
    color: TERRACOTTA,
    letterSpacing: 0.3,
  },
  brandTagline: {
    marginTop: 2,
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
    paddingTop: 24,
    paddingBottom: 32,
    shadowColor: '#2A1E18',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 8,
  },
  formHeader: {
    marginBottom: 18,
  },
  formTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: TEXT_DARK,
  },
  formSubtitle: {
    marginTop: 5,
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
    gap: 14,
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
    height: 50,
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
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 2,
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
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: TERRACOTTA,
    borderColor: TERRACOTTA,
  },
  termsText: {
    flex: 1,
    fontSize: 12.5,
    color: TEXT_MUTED,
    lineHeight: 18,
  },
  termsHighlight: {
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
    marginTop: 22,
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
