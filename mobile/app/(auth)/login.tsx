import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { FontAwesome5, FontAwesome6 } from '@expo/vector-icons';
import { useAuth } from '../../contexts/AuthContext';

const schema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

type Form = z.infer<typeof schema>;

export default function Login() {
  const { signIn, isLoading } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);

  const { control, handleSubmit, setValue } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({ pathname: '/', params: { page: 'welcome' } });
    }
  };

  const onSubmit = async (v: Form) => {
    setErrorMsg(null);
    try {
      await signIn(v.email, v.password);
      router.replace('/(tabs)');
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Đăng nhập không thành công. Vui lòng kiểm tra lại thông tin.';
      setErrorMsg(msg);
      if (Platform.OS !== 'web') {
        Alert.alert('Đăng nhập thất bại', msg);
      }
    }
  };

  const fillQuick = (email: string, pass: string) => {
    setErrorMsg(null);
    setValue('email', email, { shouldValidate: true });
    setValue('password', pass, { shouldValidate: true });
  };

  return (
    <View style={styles.outerWrapper}>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.frame}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.flexOne}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Top-left circular back button */}
            <View style={styles.topBar}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={handleBack}
                activeOpacity={0.75}
                accessibilityLabel="Quay lại màn hình chào mừng"
              >
                <FontAwesome6 name="chevron-left" size={16} color="#1F1A17" />
              </TouchableOpacity>
            </View>

            {/* Left-aligned Header */}
            <View style={styles.headerBlock}>
              <Text style={styles.title}>Đăng nhập</Text>
              <Text style={styles.subtitle}>
                Nhập tài khoản quản lý hoặc nhân viên để truy cập hệ thống vận hành.
              </Text>
            </View>

            {/* Error Banner */}
            {errorMsg ? (
              <View style={styles.errorBanner}>
                <FontAwesome6 name="circle-exclamation" size={15} color="#DC2626" />
                <Text style={styles.errorBannerText}>{errorMsg}</Text>
              </View>
            ) : null}

            {/* Clean Login Form */}
            <View style={styles.formBlock}>
              {/* Email Input */}
              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value }, fieldState }) => (
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Email</Text>
                    <View
                      style={[
                        styles.inputWrapper,
                        focusedField === 'email' && styles.inputWrapperFocused,
                        fieldState.error && styles.inputWrapperError,
                      ]}
                    >
                      <View style={styles.inputLeftIcon}>
                        <FontAwesome6
                          name="envelope"
                          size={15}
                          color={focusedField === 'email' ? '#E85D2A' : '#8C8278'}
                        />
                      </View>
                      <TextInput
                        style={styles.input}
                        autoCapitalize="none"
                        autoCorrect={false}
                        keyboardType="email-address"
                        textContentType="emailAddress"
                        placeholder="email@aln.local"
                        placeholderTextColor="#ABA298"
                        value={value}
                        onChangeText={onChange}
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

              {/* Password Input */}
              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value }, fieldState }) => (
                  <View style={styles.fieldGroup}>
                    <Text style={styles.fieldLabel}>Mật khẩu</Text>
                    <View
                      style={[
                        styles.inputWrapper,
                        focusedField === 'password' && styles.inputWrapperFocused,
                        fieldState.error && styles.inputWrapperError,
                      ]}
                    >
                      <View style={styles.inputLeftIcon}>
                        <FontAwesome6
                          name="lock"
                          size={15}
                          color={focusedField === 'password' ? '#E85D2A' : '#8C8278'}
                        />
                      </View>
                      <TextInput
                        style={styles.input}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        textContentType="password"
                        placeholder="Nhập mật khẩu của bạn"
                        placeholderTextColor="#ABA298"
                        value={value}
                        onChangeText={onChange}
                        onFocus={() => setFocusedField('password')}
                        onBlur={() => {
                          setFocusedField(null);
                          onBlur();
                        }}
                        returnKeyType="done"
                        onSubmitEditing={() => {
                          void handleSubmit(onSubmit)();
                        }}
                      />
                      <TouchableOpacity
                        style={styles.eyeButton}
                        onPress={() => setShowPassword((prev) => !prev)}
                        activeOpacity={0.7}
                        accessibilityLabel={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      >
                        <FontAwesome6
                          name={showPassword ? 'eye-slash' : 'eye'}
                          size={15}
                          color="#8C8278"
                        />
                      </TouchableOpacity>
                    </View>
                    {fieldState.error?.message ? (
                      <Text style={styles.fieldError}>{fieldState.error.message}</Text>
                    ) : null}
                  </View>
                )}
              />

              {/* Primary Pill Submit Button */}
              <TouchableOpacity
                style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
                onPress={() => {
                  void handleSubmit(onSubmit)();
                }}
                disabled={isLoading}
                activeOpacity={0.88}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFDF9" />
                ) : (
                  <Text style={styles.submitButtonText}>Đăng nhập</Text>
                )}
              </TouchableOpacity>
            </View>

            {/* Quick Demo Account Pills (Admin / Staff) */}
            <View style={styles.demoSection}>
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>Điền nhanh tài khoản test</Text>
                <View style={styles.dividerLine} />
              </View>

              <View style={styles.demoButtonsRow}>
                <TouchableOpacity
                  style={styles.demoPill}
                  onPress={() => fillQuick('admin@aln.local', 'Admin@123')}
                  activeOpacity={0.75}
                >
                  <FontAwesome5 name="user-shield" size={13} color="#E85D2A" />
                  <Text style={styles.demoPillText}>Admin</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.demoPill}
                  onPress={() => fillQuick('staff@aln.local', 'Staff@123')}
                  activeOpacity={0.75}
                >
                  <FontAwesome5 name="concierge-bell" size={13} color="#6B635B" />
                  <Text style={styles.demoPillText}>Staff</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Register Link */}
            <View style={styles.footerRow}>
              <Text style={styles.footerLabel}>Chưa có tài khoản? </Text>
              <Link href="/(auth)/register" style={styles.registerLink}>
                Tạo tài khoản nhân viên
              </Link>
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
    backgroundColor: Platform.OS === 'web' ? '#F2ECE4' : '#FAF7F2',
    alignItems: 'center',
  },
  frame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 440 : undefined,
    backgroundColor: '#FAF7F2',
    ...(Platform.OS === 'web'
      ? {
          shadowColor: '#1F1A17',
          shadowOffset: { width: 0, height: 12 },
          shadowOpacity: 0.08,
          shadowRadius: 28,
        }
      : {}),
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAE3DA',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1F1A17',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  headerBlock: {
    marginBottom: 26,
    gap: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#1F1A17',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: '#6B635B',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 18,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: '#B91C1C',
    fontWeight: '600',
  },
  formBlock: {
    gap: 16,
  },
  fieldGroup: {
    gap: 7,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3D352E',
    marginLeft: 2,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EAE3DA',
    paddingHorizontal: 14,
  },
  inputWrapperFocused: {
    borderColor: '#E85D2A',
    shadowColor: '#E85D2A',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  inputWrapperError: {
    borderColor: '#DC2626',
  },
  inputLeftIcon: {
    width: 24,
    alignItems: 'center',
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#1F1A17',
    paddingVertical: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  eyeButton: {
    padding: 6,
    marginLeft: 4,
  },
  fieldError: {
    fontSize: 12,
    color: '#DC2626',
    marginLeft: 4,
    fontWeight: '500',
  },
  submitButton: {
    marginTop: 10,
    width: '100%',
    height: 54,
    borderRadius: 999,
    backgroundColor: '#E85D2A',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#E85D2A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 4,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#FFFDF9',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  demoSection: {
    marginTop: 30,
    gap: 14,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E6DDD3',
  },
  dividerText: {
    fontSize: 12,
    color: '#8C8278',
    fontWeight: '600',
  },
  demoButtonsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  demoPill: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2D9CE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  demoPillText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#3D352E',
  },
  footerRow: {
    marginTop: 'auto',
    paddingTop: 28,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  footerLabel: {
    fontSize: 14,
    color: '#6B635B',
  },
  registerLink: {
    fontSize: 14,
    color: '#E85D2A',
    fontWeight: '700',
  },
});
