import { Link, router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View, TouchableOpacity, Alert } from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ScreenContainer } from '../../components/layout/ScreenContainer';
import { Card } from '../../components/ui/Card';
import { colors } from '../../constants/theme';
import { Colors } from '../../constants/Colors';

const schema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Min 6 characters'),
});

type Form = z.infer<typeof schema>;

export default function Login() {
  const { signIn, isLoading } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { control, handleSubmit, setValue } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (v: Form) => {
    setErrorMsg(null);
    try {
      await signIn(v.email, v.password);
      router.replace('/(tabs)');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Đăng nhập không thành công. Vui lòng kiểm tra lại thông tin.');
      Alert.alert('Đăng nhập thất bại', err?.message || 'Email hoặc mật khẩu không chính xác.');
    }
  };

  const fillQuick = (email: string, pass: string) => {
    setValue('email', email);
    setValue('password', pass);
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={{ padding: 20, flexGrow: 1, justifyContent: 'center' }}>
          <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text }}>ALNrestaurant</Text>
          <Text style={{ color: colors.muted, marginTop: 4, marginBottom: 20 }}>Hệ thống quản lý nhà hàng thông minh</Text>

          {errorMsg ? (
            <View style={{ backgroundColor: Colors.dangerLight, padding: 12, borderRadius: 10, marginBottom: 14 }}>
              <Text style={{ color: Colors.danger, fontSize: 13, fontWeight: '600' }}>{errorMsg}</Text>
            </View>
          ) : null}

          <Card>
            <View style={{ gap: 12 }}>
              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, value }, fieldState }) => (
                  <Input
                    label="Email"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={value}
                    onChangeText={onChange}
                    errorText={fieldState.error?.message}
                    placeholder="email@aln.local"
                  />
                )}
              />
              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, value }, fieldState }) => (
                  <Input
                    label="Mật khẩu"
                    secureTextEntry
                    value={value}
                    onChangeText={onChange}
                    errorText={fieldState.error?.message}
                    placeholder="••••••••"
                  />
                )}
              />
              <Button loading={isLoading} onPress={handleSubmit(onSubmit)}>
                Đăng nhập
              </Button>
            </View>
          </Card>

          {/* Quick Demo Credentials */}
          <View style={{ marginTop: 20, gap: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' }}>
              Tài khoản mẫu:
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => fillQuick('admin@aln.local', 'Admin@123')}
                style={{
                  flex: 1,
                  backgroundColor: Colors.primaryLight,
                  padding: 10,
                  borderRadius: 10,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: Colors.primaryDark }}>ADMIN</Text>
                <Text style={{ fontSize: 11, color: Colors.textSecondary }}>admin@aln.local</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => fillQuick('staff@aln.local', 'Staff@123')}
                style={{
                  flex: 1,
                  backgroundColor: Colors.warningLight,
                  padding: 10,
                  borderRadius: 10,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: Colors.warning }}>STAFF</Text>
                <Text style={{ fontSize: 11, color: Colors.textSecondary }}>staff@aln.local</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Link
            href="/(auth)/register"
            style={{ textAlign: 'center', marginTop: 20, color: colors.primary, fontWeight: '600' }}
          >
            Tạo tài khoản nhân viên mới
          </Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}
