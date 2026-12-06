import React, { useEffect, useState } from 'react';
import { Animated, Image, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome6 } from '@expo/vector-icons';

const LOGO_SOURCE = require('../../assets/images/logo-aln.png');
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export default function WelcomeScreen() {
  const [floatY] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const floatingLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatY, {
          toValue: -6,
          duration: 1800,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(floatY, {
          toValue: 0,
          duration: 1800,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    floatingLoop.start();

    return () => {
      floatingLoop.stop();
    };
  }, [floatY]);

  return (
    <View style={styles.outerWrapper}>
      <StatusBar style="light" />
      <View style={styles.frame}>
        {/* Top Hero (~52% height): Clean solid terracotta orange */}
        <View style={styles.heroSection}>
          <SafeAreaView edges={['top']} style={styles.heroSafeArea}>
            <View style={styles.brandPill}>
              <FontAwesome6 name="utensils" size={12} color="#FFFDF9" />
              <Text style={styles.brandPillText}>ALNrestaurant</Text>
            </View>

            <Animated.View style={[styles.logoWrapper, { transform: [{ translateY: floatY }] }]}>
              <View style={styles.logoBadgeShadow}>
                <View style={styles.logoBadge}>
                  <Image source={LOGO_SOURCE} style={styles.logoImage} resizeMode="contain" />
                </View>
              </View>
            </Animated.View>
          </SafeAreaView>
        </View>

        {/* Bottom Content (~48% height): Warm cream, compact spacing */}
        <SafeAreaView edges={['bottom']} style={styles.bottomSection}>
          <View style={styles.bottomContent}>
            <View style={styles.copyBlock}>
              <Text style={styles.title}>Quản lý nhà hàng tinh gọn mỗi ngày.</Text>
              <Text style={styles.subtitle}>
                Theo dõi đơn gọi món QR, kiểm soát kho và doanh thu theo thời gian thực.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => router.push('/(auth)/login')}
              activeOpacity={0.88}
            >
              <Text style={styles.primaryButtonText}>Đăng nhập</Text>
              <FontAwesome6 name="arrow-right" size={15} color="#FFFDF9" />
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    flex: 1,
    backgroundColor: '#FAF7F2',
    alignItems: 'center',
  },
  frame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 440 : undefined,
    backgroundColor: '#FAF7F2',
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          shadowColor: '#1F1A17',
          shadowOffset: { width: 0, height: 12 },
          shadowOpacity: 0.08,
          shadowRadius: 28,
        }
      : {}),
  },
  heroSection: {
    flex: 52,
    backgroundColor: '#E85D2A',
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    overflow: 'hidden',
  },
  heroSafeArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: 28,
    paddingHorizontal: 24,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 253, 249, 0.18)',
  },
  brandPillText: {
    color: '#FFFDF9',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  logoWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBadgeShadow: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#FFFFFF',
    shadowColor: '#7A2308',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  logoBadge: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#FFFFFF',
    padding: 18,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  bottomSection: {
    flex: 48,
    backgroundColor: '#FAF7F2',
  },
  bottomContent: {
    flex: 1,
    justifyContent: 'flex-start',
    paddingHorizontal: 26,
    paddingTop: 28,
    paddingBottom: 32,
    gap: 24,
  },
  copyBlock: {
    gap: 10,
  },
  title: {
    fontSize: 27,
    lineHeight: 34,
    fontWeight: '800',
    color: '#1F1A17',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 23,
    color: '#6B635B',
    fontWeight: '400',
  },
  primaryButton: {
    width: '100%',
    height: 54,
    borderRadius: 999,
    backgroundColor: '#E85D2A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#E85D2A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.26,
    shadowRadius: 12,
    elevation: 4,
  },
  primaryButtonText: {
    color: '#FFFDF9',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
