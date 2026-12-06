import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

interface WarmHeroBackdropProps {
  /** Unique prefix for SVG gradient IDs so Splash & Welcome never collide on Web */
  idPrefix?: string;
}

/**
 * Shared warm terracotta orange gradient backdrop with subtle clouds
 * and 4-pointed sparkle stars for Splash and Welcome screens.
 */
export function WarmHeroBackdrop({ idPrefix = 'aln' }: WarmHeroBackdropProps) {
  const gradId = `${idPrefix}-terracotta-grad`;
  const cloudGradId = `${idPrefix}-cloud-grad`;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 390 520" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0.2" y2="1">
            <Stop offset="0%" stopColor="#F26E38" />
            <Stop offset="55%" stopColor="#E85D2A" />
            <Stop offset="100%" stopColor="#D94A1E" />
          </LinearGradient>
          <LinearGradient id={cloudGradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FFF6EE" stopOpacity="0.22" />
            <Stop offset="100%" stopColor="#FFE1CE" stopOpacity="0.06" />
          </LinearGradient>
        </Defs>

        {/* Terracotta background gradient */}
        <Rect x="0" y="0" width="390" height="520" fill={`url(#${gradId})`} />

        {/* Soft ambient warm glow circles */}
        <Circle cx="320" cy="60" r="110" fill="#FF9E6D" fillOpacity="0.16" />
        <Circle cx="55" cy="145" r="90" fill="#FFB288" fillOpacity="0.12" />

        {/* Decorative soft cloud 1 (top-left) */}
        <Path
          d="M-24 128 C-24 111 -9 98 9 98 C15 80 33 68 53 68 C78 68 98 86 101 109 C114 111 124 121 124 134 C124 148 112 158 97 158 L-8 158 C-17 158 -24 145 -24 128 Z"
          fill={`url(#${cloudGradId})`}
        />

        {/* Decorative soft cloud 2 (upper-right) */}
        <Path
          d="M254 118 C254 103 266 91 282 91 C288 74 305 62 325 62 C348 62 367 78 371 99 C386 101 398 112 398 126 C398 141 386 151 370 151 L276 151 C264 151 254 137 254 118 Z"
          fill={`url(#${cloudGradId})`}
        />

        {/* Decorative soft cloud 3 (mid-subtle accent) */}
        <Path
          d="M118 205 C118 195 127 187 138 187 C144 176 156 170 169 170 C186 170 199 181 202 195 C211 197 218 204 218 213 C218 222 210 229 200 229 L134 229 C125 229 118 219 118 205 Z"
          fill="#FFFDF9"
          fillOpacity="0.08"
        />

        {/* 4-pointed sparkle stars (subtle cream-white) */}
        <Path
          d="M92 48 Q94 60 106 62 Q94 64 92 76 Q90 64 78 62 Q90 60 92 48 Z"
          fill="#FFFDF9"
          fillOpacity="0.65"
        />
        <Path
          d="M226 42 Q227.5 50 235.5 51.5 Q227.5 53 226 61 Q224.5 53 216.5 51.5 Q224.5 50 226 42 Z"
          fill="#FFFDF9"
          fillOpacity="0.55"
        />
        <Path
          d="M326 168 Q327.8 177 336.8 178.8 Q327.8 180.6 326 189.6 Q324.2 180.6 315.2 178.8 Q324.2 177 326 168 Z"
          fill="#FFFDF9"
          fillOpacity="0.50"
        />
        <Path
          d="M52 194 Q53.2 200 59.2 201.2 Q53.2 202.4 52 208.4 Q50.8 202.4 44.8 201.2 Q50.8 200 52 194 Z"
          fill="#FFFDF9"
          fillOpacity="0.42"
        />
        <Circle cx="164" cy="96" r="2.5" fill="#FFFDF9" fillOpacity="0.45" />
        <Circle cx="288" cy="48" r="2" fill="#FFFDF9" fillOpacity="0.4" />
        <Circle cx="348" cy="216" r="2" fill="#FFFDF9" fillOpacity="0.35" />
      </Svg>
    </View>
  );
}
