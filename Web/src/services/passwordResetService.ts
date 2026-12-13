/**
 * Şifre Sıfırlama Servisi (OTP-Tabanlı)
 * 
 * API Endpoints:
 * - POST /api/auth/forgot-password → OTP kodu gönder
 * - POST /api/auth/verify-otp → OTP kodunu doğrula
 * - POST /api/auth/reset-password-otp → Şifreyi sıfırla
 * 
 * Web ve Mobile uygulamalarında kullanılabilir
 */

import axios, { AxiosError } from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE || "http://localhost:8000";

interface ForgotPasswordResponse {
  status: string;
  message: string;
}

interface VerifyOTPResponse {
  status: string;
  message: string;
}

interface ResetPasswordResponse {
  status: string;
  message: string;
}

interface ApiError {
  status: number;
  message: string;
  detail?: string;
}

class PasswordResetService {
  /**
   * Şifre sıfırlama talebini başlat
   * Email adresine 6 haneli OTP kodu gönder
   */
  async requestPasswordReset(email: string): Promise<ForgotPasswordResponse> {
    try {
      const response = await axios.post<ForgotPasswordResponse>(
        `${API_BASE_URL}/api/auth/forgot-password`,
        { email },
        {
          headers: {
            "Content-Type": "application/json",
          },
          timeout: 15000,
        }
      );

      return response.data;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  /**
   * OTP kodunu doğrula
   * Email + OTP kombinasyonunu kontrol et
   */
  async verifyOTP(email: string, otp_code: string): Promise<VerifyOTPResponse> {
    try {
      const response = await axios.post<VerifyOTPResponse>(
        `${API_BASE_URL}/api/auth/verify-otp`,
        { email, otp_code },
        {
          headers: {
            "Content-Type": "application/json",
          },
          timeout: 15000,
        }
      );

      return response.data;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  /**
   * OTP ile şifreyi sıfırla
   * Email + OTP + Yeni Şifre ile şifre güncellemeleri
   */
  async resetPasswordWithOTP(
    email: string,
    otp_code: string,
    new_password: string
  ): Promise<ResetPasswordResponse> {
    try {
      const response = await axios.post<ResetPasswordResponse>(
        `${API_BASE_URL}/api/auth/reset-password-otp`,
        {
          email,
          otp_code,
          new_password,
        },
        {
          headers: {
            "Content-Type": "application/json",
          },
          timeout: 15000,
        }
      );

      return response.data;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  /**
   * Hata işlemleme
   */
  private _handleError(error: unknown): ApiError {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<any>;

      // Backend'den dönen hata
      if (axiosError.response) {
        const status = axiosError.response.status;
        const detail =
          axiosError.response.data?.detail ||
          axiosError.response.data?.message ||
          "Bilinmeyen hata";

        console.error(`[PasswordReset] Hata ${status}:`, detail);

        return {
          status,
          message: detail,
          detail: detail,
        };
      }

      // Ağ hatası
      if (axiosError.request) {
        console.error("[PasswordReset] Ağ hatası:", axiosError.message);
        return {
          status: 0,
          message: "Ağ bağlantısı kurulamadı. Lütfen internet bağlantınızı kontrol edin.",
        };
      }

      // İstek oluşturma hatası
      console.error("[PasswordReset] İstek hatası:", axiosError.message);
      return {
        status: 0,
        message: "İstek gönderilirken hata oluştu.",
      };
    }

    // Bilinmeyen hata
    console.error("[PasswordReset] Beklenmeyen hata:", error);
    return {
      status: 0,
      message: "Beklenmeyen bir hata oluştu.",
    };
  }
}

// Singleton instance
export const passwordResetService = new PasswordResetService();

export default passwordResetService;
