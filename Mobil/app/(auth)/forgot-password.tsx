/**
 * Şifre Sıfırlama Ekranı (React Native / Expo)
 * 
 * 3 Aşamalı Akış:
 * 1. E-posta giriş
 * 2. OTP kodu doğrulama (6 hane)
 * 3. Yeni şifre belirleme
 * 
 * Navigation: (auth)/login → (auth)/forgot-password
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Animated,
  SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { Mail, Lock, ArrowLeft, Eye, EyeOff, CheckCircle2, AlertCircle, Clock, RefreshCw } from 'lucide-react-native';
import Toast from 'react-native-toast-message';
import { Colors } from '../../constants/Colors';
import passwordResetService from '../../services/passwordResetService';

type Stage = 'email' | 'otp' | 'newPassword' | 'success';

export default function ForgotPasswordScreen() {
  // ─── Global State ───
  const [stage, setStage] = useState<Stage>('email');
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Animation on stage change
  useEffect(() => {
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [stage]);

  // ─── Stage 1: Email Input ───
  const handleEmailSubmit = async () => {
    if (!email || !email.includes('@')) {
      Toast.show({
        type: 'error',
        text1: 'Hata',
        text2: 'Lütfen geçerli bir e-posta adresi girin.',
      });
      return;
    }

    setIsLoading(true);
    try {
      await passwordResetService.requestPasswordReset(email);
      Toast.show({
        type: 'success',
        text1: 'Başarılı',
        text2: 'Şifre sıfırlama kodu e-posta adresinize gönderildi.',
      });
      setStage('otp');
      setOtpTimer(900); // 15 dakika
    } catch (error: any) {
      // Security: Always show same message
      Toast.show({
        type: 'success',
        text1: 'Başarılı',
        text2: 'Şifre sıfırlama kodu e-posta adresinize gönderildi.',
      });
      setStage('otp');
      setOtpTimer(900); // 15 dakika
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Stage 2: OTP Verification ───
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpTimer, setOtpTimer] = useState(0);
  const otpInputRefs = useRef<TextInput[]>([]);

  useEffect(() => {
    if (otpTimer <= 0) return;
    const interval = setInterval(() => {
      setOtpTimer((t) => Math.max(0, t - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [otpTimer]);

  const handleOtpInput = (value: string, index: number) => {
    if (!/^\d?$/.test(value)) return;

    const newDigits = [...otpDigits];
    newDigits[index] = value;
    setOtpDigits(newDigits);

    // Auto-focus to next
    if (value && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, value: string) => {
    if (value === '' && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const otpCode = otpDigits.join('');
  const isOtpComplete = otpCode.length === 6;

  const handleOtpVerify = async () => {
    if (!isOtpComplete) {
      Toast.show({
        type: 'error',
        text1: 'Hata',
        text2: 'Lütfen 6 haneli kodu tamamen girin.',
      });
      return;
    }

    setIsLoading(true);
    try {
      await passwordResetService.verifyOTP(email, otpCode);
      Toast.show({
        type: 'success',
        text1: 'Başarılı',
        text2: 'OTP kodu doğrulandı.',
      });
      setStage('newPassword');
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Hata',
        text2: error.message || 'Geçersiz OTP kodu.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setIsLoading(true);
    try {
      await passwordResetService.requestPasswordReset(email);
      Toast.show({
        type: 'success',
        text1: 'Başarılı',
        text2: 'Yeni OTP kodu gönderildi.',
      });
      setOtpDigits(['', '', '', '', '', '']);
      setOtpTimer(900); // 15 dakika
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Hata',
        text2: 'OTP yeniden gönderilemedi.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Stage 3: New Password ───
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleResetPassword = async () => {
    if (newPassword.length < 6) {
      Toast.show({
        type: 'error',
        text1: 'Hata',
        text2: 'Şifre en az 6 karakter olmalıdır.',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      Toast.show({
        type: 'error',
        text1: 'Hata',
        text2: 'Şifreler eşleşmiyor.',
      });
      return;
    }

    setIsLoading(true);
    try {
      await passwordResetService.resetPasswordWithOTP(email, otpCode, newPassword);
      Toast.show({
        type: 'success',
        text1: 'Başarılı',
        text2: 'Şifreniz başarıyla güncellendi!',
      });
      setStage('success');
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Hata',
        text2: error.message || 'Şifre güncellenemedi.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Format Time ───
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.slate[50] }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 16 }} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 24 }}>
            <TouchableOpacity
              onPress={() => {
                if (stage === 'email') {
                  router.back();
                } else {
                  setStage('email');
                  setOtpDigits(['', '', '', '', '', '']);
                  setOtpTimer(0);
                }
              }}
              style={{ paddingRight: 12 }}
            >
              <ArrowLeft size={24} color={Colors.slate[900]} />
            </TouchableOpacity>
            <View>
              <Text style={{ fontSize: 20, fontWeight: '700', color: Colors.slate[900] }}>
                {stage === 'email' && 'Şifremi Sıfırla'}
                {stage === 'otp' && 'OTP Kodunu Girin'}
                {stage === 'newPassword' && 'Yeni Şifre Belirle'}
                {stage === 'success' && 'Başarılı!'}
              </Text>
              <Text style={{ fontSize: 13, color: Colors.slate[600], marginTop: 4 }}>
                {stage === 'email' && 'Şifrenizi sıfırlamak için e-posta adresinizi girin'}
                {stage === 'otp' && 'E-posta adresinize gönderilen kodu girin'}
                {stage === 'newPassword' && 'Yeni şifrenizi belirleyin'}
                {stage === 'success' && 'Şifreniz başarıyla güncellendi'}
              </Text>
            </View>
          </View>

          {/* Content */}
          <Animated.View style={{ opacity: fadeAnim, flex: 1 }}>
            {/* Stage 1: Email */}
            {stage === 'email' && (
              <View style={{ gap: 16 }}>
                {/* Email Input */}
                <View style={{ gap: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: Colors.slate[700] }}>
                    E-posta Adresi
                  </Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: 12,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: Colors.slate[300],
                      backgroundColor: Colors.slate[50],
                    }}
                  >
                    <Mail size={20} color={Colors.brand[600]} />
                    <TextInput
                      style={{
                        flex: 1,
                        paddingVertical: 12,
                        paddingHorizontal: 12,
                        fontSize: 15,
                        color: Colors.slate[900],
                      }}
                      placeholder="ornek@domain.com"
                      placeholderTextColor={Colors.slate[400]}
                      value={email}
                      onChangeText={setEmail}
                      editable={!isLoading}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                  </View>
                </View>

                {/* Submit Button */}
                <TouchableOpacity
                  onPress={handleEmailSubmit}
                  disabled={isLoading || !email}
                  style={{
                    backgroundColor: Colors.brand[600],
                    paddingVertical: 14,
                    borderRadius: 8,
                    alignItems: 'center',
                    opacity: isLoading || !email ? 0.5 : 1,
                  }}
                >
                  {isLoading ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <Text style={{ fontSize: 15, fontWeight: '600', color: 'white' }}>
                      Kodu Gönder
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* Stage 2: OTP */}
            {stage === 'otp' && (
              <View style={{ gap: 20 }}>
                {/* OTP Inputs */}
                <View style={{ gap: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: Colors.slate[700] }}>
                    6 Haneli OTP Kodunu Girin
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'space-between' }}>
                    {otpDigits.map((digit, index) => (
                      <TextInput
                        key={index}
                        ref={(ref) => {
                          if (ref) otpInputRefs.current[index] = ref;
                        }}
                        style={{
                          flex: 1,
                          height: 56,
                          borderWidth: 2,
                          borderColor: Colors.slate[300],
                          borderRadius: 8,
                          fontSize: 24,
                          fontWeight: '700',
                          textAlign: 'center',
                          color: Colors.brand[600],
                          backgroundColor: Colors.brand[50],
                        }}
                        maxLength={1}
                        keyboardType="numeric"
                        value={digit}
                        onChangeText={(value) => handleOtpInput(value, index)}
                        onKeyPress={({ nativeEvent }) => {
                          if (nativeEvent.key === 'Backspace') {
                            handleOtpKeyDown(index, '');
                          }
                        }}
                        editable={!isLoading}
                      />
                    ))}
                  </View>
                </View>

                {/* Timer */}
                {otpTimer > 0 && (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      backgroundColor: '#dbeafe',
                      borderRadius: 8,
                      borderLeftWidth: 4,
                      borderLeftColor: '#2563eb',
                    }}
                  >
                    <Text style={{ fontSize: 13, color: '#1e40af', fontWeight: '500' }}>
                      Kod <Text style={{ fontWeight: '600' }}>{formatTime(otpTimer)}</Text> içinde geçerlidir
                    </Text>
                  </View>
                )}

                {/* Verify Button */}
                <TouchableOpacity
                  onPress={handleOtpVerify}
                  disabled={isLoading || !isOtpComplete}
                  style={{
                    backgroundColor: Colors.brand[600],
                    paddingVertical: 14,
                    borderRadius: 8,
                    alignItems: 'center',
                    opacity: isLoading || !isOtpComplete ? 0.5 : 1,
                  }}
                >
                  {isLoading ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <Text style={{ fontSize: 15, fontWeight: '600', color: 'white' }}>
                      Kodu Doğrula
                    </Text>
                  )}
                </TouchableOpacity>

                {/* Resend Button */}
                {otpTimer === 0 && (
                  <TouchableOpacity onPress={handleResendOtp} disabled={isLoading}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: '600',
                        color: Colors.brand[600],
                        textAlign: 'center',
                        opacity: isLoading ? 0.5 : 1,
                      }}
                    >
                      Yeni Kod Gönder
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Stage 3: New Password */}
            {stage === 'newPassword' && (
              <View style={{ gap: 16 }}>
                {/* New Password */}
                <View style={{ gap: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: Colors.slate[700] }}>
                    Yeni Şifre
                  </Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: 12,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: Colors.slate[300],
                      backgroundColor: Colors.slate[50],
                    }}
                  >
                    <Lock size={20} color={Colors.brand[600]} />
                    <TextInput
                      style={{
                        flex: 1,
                        paddingVertical: 12,
                        paddingHorizontal: 12,
                        fontSize: 15,
                        color: Colors.slate[900],
                      }}
                      placeholder="En az 6 karakter"
                      placeholderTextColor={Colors.slate[400]}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      secureTextEntry={!showPassword}
                      editable={!isLoading}
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                      {showPassword ? (
                        <EyeOff size={20} color={Colors.slate[400]} />
                      ) : (
                        <Eye size={20} color={Colors.slate[400]} />
                      )}
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Confirm Password */}
                <View style={{ gap: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: Colors.slate[700] }}>
                    Şifreyi Onayla
                  </Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: 12,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: Colors.slate[300],
                      backgroundColor: Colors.slate[50],
                    }}
                  >
                    <Lock size={20} color={Colors.brand[600]} />
                    <TextInput
                      style={{
                        flex: 1,
                        paddingVertical: 12,
                        paddingHorizontal: 12,
                        fontSize: 15,
                        color: Colors.slate[900],
                      }}
                      placeholder="Şifreyi tekrar girin"
                      placeholderTextColor={Colors.slate[400]}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      secureTextEntry={!showPassword}
                      editable={!isLoading}
                    />
                  </View>
                </View>

                {/* Password Match Indicator */}
                {newPassword.length > 0 && (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      backgroundColor:
                        newPassword === confirmPassword && newPassword.length >= 6
                          ? '#dcfce7'
                          : '#fee2e2',
                      borderRadius: 6,
                      borderLeftWidth: 4,
                      borderLeftColor:
                        newPassword === confirmPassword && newPassword.length >= 6
                          ? '#22c55e'
                          : '#dc2626',
                    }}
                  >
                    {newPassword === confirmPassword && newPassword.length >= 6 ? (
                      <CheckCircle2 size={16} color="#22c55e" />
                    ) : (
                      <AlertCircle size={16} color="#dc2626" />
                    )}
                    <Text
                      style={{
                        fontSize: 13,
                        color:
                          newPassword === confirmPassword && newPassword.length >= 6
                            ? '#166534'
                            : '#dc2626',
                        fontWeight: '500',
                      }}
                    >
                      {newPassword.length < 6
                        ? 'En az 6 karakter olmalıdır'
                        : newPassword === confirmPassword
                          ? '✓ Şifreler eşleşiyor'
                          : '✗ Şifreler eşleşmiyor'}
                    </Text>
                  </View>
                )}

                {/* Submit Button */}
                <TouchableOpacity
                  onPress={handleResetPassword}
                  disabled={
                    isLoading ||
                    newPassword.length < 6 ||
                    newPassword !== confirmPassword
                  }
                  style={{
                    backgroundColor: Colors.brand[600],
                    paddingVertical: 14,
                    borderRadius: 8,
                    alignItems: 'center',
                    opacity:
                      isLoading || newPassword.length < 6 || newPassword !== confirmPassword
                        ? 0.5
                        : 1,
                  }}
                >
                  {isLoading ? (
                    <ActivityIndicator color="white" size="small" />
                  ) : (
                    <Text style={{ fontSize: 15, fontWeight: '600', color: 'white' }}>
                      Şifreyi Güncelle
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* Stage 4: Success */}
            {stage === 'success' && (
              <View style={{ justifyContent: 'center', alignItems: 'center', gap: 16 }}>
                <View
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: 40,
                    backgroundColor: '#dcfce7',
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  <CheckCircle2 size={40} color="#22c55e" />
                </View>
                <Text style={{ fontSize: 18, fontWeight: '700', color: Colors.slate[900] }}>
                  Başarılı!
                </Text>
                <Text
                  style={{
                    fontSize: 14,
                    color: Colors.slate[600],
                    textAlign: 'center',
                    lineHeight: 20,
                  }}
                >
                  Şifreniz başarıyla güncellendi. Yeni şifrenizle giriş yapabilirsiniz.
                </Text>
                <TouchableOpacity
                  onPress={() => router.replace('/(auth)/login')}
                  style={{
                    backgroundColor: Colors.brand[600],
                    paddingVertical: 14,
                    paddingHorizontal: 24,
                    borderRadius: 8,
                    width: '100%',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontSize: 15, fontWeight: '600', color: 'white' }}>
                    Giriş Sayfasına Dön
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
