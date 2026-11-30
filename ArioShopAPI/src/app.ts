
import 'dotenv/config';
import express, {
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';

import userRoutes from './routes/user.routes';
import authRoutes from './routes/auth.routes';
import categoryRoutes from './routes/category.routes';
import productRoutes from './routes/product.routes';
import commentRoutes from './routes/comment.routes';
import ratingRoutes from './routes/rating.routes';
import Cartroutes from './routes/cart.routes';
import couponRoutes from "./routes/coupon.routes";
import checkoutRouter from "./routes/checkout.routes";

const app = express();

// Security headers
app.use(helmet());

// Allow cross-origin requests
app.use(cors());

// Parse incoming JSON
app.use(express.json());

// Log incoming HTTP requests
app.use(morgan('dev'));

app.use((req, _res, next) => {
  console.log(`[DEBUG] ${req.method} ${req.originalUrl}`);
  next();
});

// General rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

app.use(limiter);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/products', commentRoutes);
app.use('/api/products', ratingRoutes);
app.use('/api/cart', Cartroutes);
app.use("/api/admin/coupons", couponRoutes);
app.use("/api/checkout", checkoutRouter);

// Handle unknown routes
app.use((_req: Request, res: Response): void => {
  res.status(404).json({
    message: 'Route not found',
  });
});

// Central error handler
app.use((
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void => {
  console.error(error);

  if (res.headersSent) {
    next(error);
    return;
  }

  res.status(500).json({
    message: 'Internal server error',
  });
});

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

export default app;
