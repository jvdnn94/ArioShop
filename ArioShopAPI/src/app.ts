import "dotenv/config";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import morgan from "morgan";

import userRoutes from "./routes/user.routes";
import authRoutes from "./routes/auth.routes";
import categoryRoutes from "./routes/category.routes";
import productRoutes from "./routes/product.routes";
import commentRoutes from "./routes/comment.routes";
import ratingRoutes from "./routes/rating.routes";
import bannerRoutes from "./routes/banner.routes";
import Cartroutes from "./routes/cart.routes";
import couponRoutes from "./routes/coupon.routes";
import checkoutRouter from "./routes/checkout.routes";
import imageKitRoutes from './routes/imagekit.routes';
import wishlistRoutes from "./routes/wishlist.routes";
import specificationRoutes from "./routes/specification.routes";

const app = express();

// Security headers
app.use(helmet());

// CORS configuration
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (process.env.NODE_ENV === "production" && allowedOrigins.length === 0) {
  throw new Error("ALLOWED_ORIGINS must be configured");
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
  }),
);

// Parse incoming JSON
app.use(express.json());

// Log incoming HTTP requests
app.use(morgan("dev"));

// General rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.use(limiter);

// Login & Register rate limit
const authLoginRegisterLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many authentication attempts. Please try again later.",
  },
});

// Refresh token rate limit
const authRefreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many refresh requests. Please try again later.",
  },
});

// Apply dedicated limits
app.use("/api/auth/login", authLoginRegisterLimiter);
app.use("/api/auth/register", authLoginRegisterLimiter);
app.use("/api/auth/refresh", authRefreshLimiter);

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/specifications", specificationRoutes);
app.use("/api/products", productRoutes);
app.use("/api/banners", bannerRoutes);
app.use('/api/imagekit', imageKitRoutes);
app.use("/api/products", commentRoutes);
app.use("/api/products", ratingRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/cart", Cartroutes);
app.use("/api/admin/coupons", couponRoutes);
app.use("/api/checkout", checkoutRouter);

// Handle unknown routes
app.use((_req: Request, res: Response): void => {
  res.status(404).json({
    message: "Route not found",
  });
});

// Central error handler
app.use(
  (error: unknown, _req: Request, res: Response, next: NextFunction): void => {
    console.error(error);

    if (res.headersSent) {
      next(error);
      return;
    }

    res.status(500).json({
      message: "Internal server error",
    });
  },
);

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

export default app;
