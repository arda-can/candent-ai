import React from 'react';
import { View, Text } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Colors } from '../constants/Colors';

interface CircularProgressProps {
  /** 0-100 yüzdelik */
  percent: number;
  /** Dairenin boyutu */
  size?: number;
  /** Çizgi kalınlığı */
  strokeWidth?: number;
  /** Ortada gösterilecek yazı (opsiyonel, default: yüzde) */
  centerText?: string;
  /** Alt etiket */
  label?: string;
}

export default function CircularProgress({
  percent,
  size = 140,
  strokeWidth = 12,
  centerText,
  label,
}: CircularProgressProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedPercent = Math.max(0, Math.min(100, percent));
  const strokeDashoffset = circumference - (circumference * clampedPercent) / 100;

  const progressColor =
    clampedPercent > 50 ? Colors.brand[600] : clampedPercent > 20 ? Colors.risk.medium : Colors.risk.high;

  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          {/* Arka plan çemberi */}
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={Colors.slate[200]}
            strokeWidth={strokeWidth}
            fill="none"
          />
          {/* İlerleme çemberi */}
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={progressColor}
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        {/* Merkez yazı */}
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: size * 0.2, fontWeight: '900', color: Colors.slate[800] }}>
            {centerText ?? `%${clampedPercent}`}
          </Text>
          {label && (
            <Text style={{ fontSize: 11, color: Colors.slate[500], marginTop: 2, fontWeight: '600' }}>
              {label}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}
