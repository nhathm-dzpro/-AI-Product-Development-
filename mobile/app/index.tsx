import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  ImageBackground,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FontAwesome6 } from '@expo/vector-icons';

const LOGO_SOURCE = require('../assets/images/logo-aln.png');
const SPLASH_BG = require('../assets/images/splash-bg.png');
const SPLASH_DURATION_MS = 3000;
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export default function OnboardingPagerScreen() {
  const { page } = useLocalSearchParams<{ page?: string }>();
  const initialPage = page === 'welcome' ? 1 : 0;

  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const fallbackWidth = Platform.OS === 'web' ? Math.min(windowWidth, 440) : windowWidth;
  const [pageWidth, setPageWidth] = useState(fallbackWidth);
  const [activePage, setActivePage] = useState(initialPage);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const hasInteractedRef = useRef(initialPage === 1);
  const hasPositionedInitialRef = useRef(false);

  // Subtle entrance & floating animations
  const [brandOpacity] = useState(() => new Animated.Value(0));
  const [brandTranslateY] = useState(() => new Animated.Value(12));
  const [floatY] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(brandOpacity, {
        toValue: 1,
        duration: 550,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(brandTranslateY, {
        toValue: 0,
        duration: 550,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]).start();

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
  }, [brandOpacity, brandTranslateY, floatY]);

  // Auto-slide smoothly from Splash (0) -> Welcome (1) after 3 seconds unless user already swiped
  useEffect(() => {
    if (initialPage === 1) return;

    const timer = setTimeout(() => {
      if (!hasInteractedRef.current && scrollRef.current && pageWidth > 0) {
        scrollRef.current.scrollTo({ x: pageWidth, animated: true });
        setActivePage(1);
      }
    }, SPLASH_DURATION_MS);

    return () => clearTimeout(timer);
  }, [initialPage, pageWidth]);

  const handleFrameLayout = (e: LayoutChangeEvent) => {
    const measured = e.nativeEvent.layout.width;
    if (measured > 0 && Math.abs(measured - pageWidth) > 1) {
      setPageWidth(measured);
      if (activePage === 1) {
        scrollRef.current?.scrollTo({ x: measured, animated: false });
      }
    }
    if (!hasPositionedInitialRef.current && initialPage === 1 && measured > 0) {
      hasPositionedInitialRef.current = true;
      scrollRef.current?.scrollTo({ x: measured, animated: false });
    }
  };

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (pageWidth <= 0) return;
    const offsetX = e.nativeEvent.contentOffset.x;
    const nextIndex = Math.round(offsetX / pageWidth);
    if (nextIndex !== activePage && (nextIndex === 0 || nextIndex === 1)) {
      setActivePage(nextIndex);
    }
  };

  const goToPage = (index: 0 | 1) => {
    hasInteractedRef.current = true;
    setActivePage(index);
    scrollRef.current?.scrollTo({ x: index * pageWidth, animated: true });
  };

  // Position brand cluster cleanly in the upper orange zone (~22%-26% from top)
  const splashBrandTopOffset = Math.round(windowHeight * 0.22);

  return (
    <View style={styles.outerWrapper}>
      <StatusBar style="light" />
      <View style={styles.frame} onLayout={handleFrameLayout}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScrollBeginDrag={() => {
            hasInteractedRef.current = true;
          }}
          onMomentumScrollEnd={handleScroll}
          onScroll={Platform.OS === 'web' ? handleScroll : undefined}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          {/* PAGE 1: SPLASH SCREEN */}
          <View style={[styles.splashSlide, { width: pageWidth }]}>
            <ImageBackground source={SPLASH_BG} resizeMode="cover" style={styles.splashBg}>
              <SafeAreaView style={styles.splashSafeArea}>
                <Animated.View
                  style={[
                    styles.splashBrandCluster,
                    {
                      marginTop: splashBrandTopOffset,
                      opacity: brandOpacity,
                      transform: [{ translateY: brandTranslateY }],
                    },
                  ]}
                >
                  <View style={styles.splashLogoShadow}>
                    <View style={styles.splashLogoBadge}>
                      <Image source={LOGO_SOURCE} style={styles.logoImage} resizeMode="contain" />
                    </View>
                  </View>

                  <Text style={styles.splashBrandTitle}>ALNrestaurant</Text>
                  <Text style={styles.splashBrandSubtitle}>Smart Dining &amp; QR Ordering</Text>
                </Animated.View>
              </SafeAreaView>
            </ImageBackground>
          </View>

          {/* PAGE 2: WELCOME SCREEN */}
          <View style={[styles.welcomeSlide, { width: pageWidth }]}>
            {/* Top Hero (~52% height): Clean solid terracotta orange, no cartoon decorations */}
            <View style={styles.heroSection}>
              <SafeAreaView edges={['top']} style={styles.heroSafeArea}>
                <View style={styles.brandPill}>
                  <FontAwesome6 name="utensils" size={12} color="#FFFDF9" />
                  <Text style={styles.brandPillText}>ALNrestaurant</Text>
                </View>

                <Animated.View
                  style={[
                    styles.logoWrapper,
                    { transform: [{ translateY: floatY }] },
                  ]}
                >
                  <View style={styles.welcomeLogoShadow}>
                    <View style={styles.welcomeLogoBadge}>
                      <Image source={LOGO_SOURCE} style={styles.logoImage} resizeMode="contain" />
                    </View>
                  </View>
                </Animated.View>
              </SafeAreaView>
            </View>

            {/* Bottom Content (~48% height): Warm cream, compact balanced spacing */}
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
        </ScrollView>

        {/* Shared Bottom Pagination Dots (visible on both Page 1 white strip & Page 2 cream) */}
        <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={styles.paginationOverlay}>
          <View style={styles.dotsRow}>
            <TouchableOpacity
              onPress={() => goToPage(0)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Trang Splash"
            >
              <View style={[styles.dot, activePage === 0 && styles.dotActive]} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => goToPage(1)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Trang Welcome"
            >
              <View style={[styles.dot, activePage === 1 && styles.dotActive]} />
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
          shadowOpacity: 0.1,
          shadowRadius: 28,
        }
      : {}),
  },
  /* Page 1: Splash */
  splashSlide: {
    flex: 1,
    height: '100%',
    backgroundColor: '#E85D2A',
  },
  splashBg: {
    flex: 1,
  },
  splashSafeArea: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  splashBrandCluster: {
    alignItems: 'center',
    gap: 10,
  },
  splashLogoShadow: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#FFFFFF',
    shadowColor: '#7A2308',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
    marginBottom: 4,
  },
  splashLogoBadge: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#FFFFFF',
    padding: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashBrandTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  splashBrandSubtitle: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 0.4,
  },
  /* Page 2: Welcome */
  welcomeSlide: {
    flex: 1,
    height: '100%',
    backgroundColor: '#FAF7F2',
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
  welcomeLogoShadow: {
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
  welcomeLogoBadge: {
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
    paddingBottom: 56,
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
  /* Bottom Pagination Dots */
  paginationOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingBottom: 16,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#DDD3C7',
  },
  dotActive: {
    width: 24,
    backgroundColor: '#E85D2A',
  },
});
