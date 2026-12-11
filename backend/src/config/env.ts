import dotenv from "dotenv";

dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  isProduction: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
  databaseUrl: string;
  jwtSecret: string;
  cloudinaryCloudName: string;
  cloudinaryApiKey: string;
  cloudinaryApiSecret: string;
  razorpayKeyId: string;
  razorpaySecret: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  corsAllowedOrigins: string[];
  adminEmail: string;
}

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV || "development";
  const rawOrigins = process.env.CORS_ALLOWED_ORIGINS || "http://localhost:3000,https://www.dfoclothing.com";
  return {
    port: Number(process.env.PORT || process.env.SERVER_PORT || 8080),
    nodeEnv,
    isProduction: nodeEnv === "production",
    supabaseUrl: process.env.SUPABASE_URL || "",
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || "",
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    databaseUrl: process.env.DATABASE_URL || "",
    jwtSecret: process.env.JWT_SECRET || "dGVzdC1qd3Qtc2VjcmV0LWtleS1mb3ItZGV2LW9ubHktMzJieXRlcw==",
    cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
    cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || "",
    cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || "",
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY || "",
    razorpaySecret: process.env.RAZORPAY_SECRET || process.env.RAZORPAY_KEY_SECRET || "",
    smtpHost: process.env.SMTP_HOST || "smtp.gmail.com",
    smtpPort: Number(process.env.SMTP_PORT || 587),
    smtpUser: process.env.SMTP_USER || "",
    smtpPass: process.env.SMTP_PASS || "",
    corsAllowedOrigins: rawOrigins
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    adminEmail: process.env.ADMIN_EMAIL || "dhanyafactoryoutlet@gmail.com",
  };
}

export const config = loadConfig();
